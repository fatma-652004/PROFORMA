"""
========================================================
  TRAINING RECOMMENDATION SYSTEM — HYBRIDE v2
  Production-hardened version
========================================================
"""
import logging
import sys
import pandas as pd 
import numpy as np 
from sklearn.metrics.pairwise import cosine_similarity 
import warnings
warnings.filterwarnings('ignore')

import config

# ─────────────────────────────────────────────
# LOGGING SETUP
# ─────────────────────────────────────────────
def setup_logging():
    handlers = [logging.StreamHandler(sys.stdout)]
    if config.LOG_FILE:
        handlers.append(logging.FileHandler(config.LOG_FILE, encoding="utf-8"))

    logging.basicConfig(
        level=getattr(logging, config.LOG_LEVEL, logging.INFO),
        format="%(asctime)s | %(levelname)-8s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
        handlers=handlers,
        force=True
    )

setup_logging()
logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────
# 1. LOAD & VALIDATE
# ─────────────────────────────────────────────
REQUIRED_COLUMNS = {
    'matricule', 'Intitulé département', 'Emploi',
    'THEME', 'CLASSE', 'SATISFACTION FROID'
}

def load_data(path: str) -> pd.DataFrame:
    """Load and validate the training dataset."""
    try:
        df = pd.read_csv(path)
    except FileNotFoundError:
        logger.error(f"Data file not found: {path}")
        raise
    except Exception as e:
        logger.error(f"Failed to read CSV: {e}")
        raise

    missing = REQUIRED_COLUMNS - set(df.columns)
    if missing:
        raise ValueError(f"Missing required columns: {missing}")

    df['matricule']            = df['matricule'].astype(str).str.strip()
    df['Intitulé département'] = df['Intitulé département'].str.upper().str.strip()
    df['Emploi']               = df['Emploi'].str.upper().str.strip()

    logger.info(
        f"Loaded {len(df):,} records | "
        f"{df['matricule'].nunique():,} employees | "
        f"{df['THEME'].nunique():,} trainings"
    )
    return df


# ─────────────────────────────────────────────
# 2. BUILD SIMILARITY MATRIX
# ─────────────────────────────────────────────
def build_similarity_matrix(df: pd.DataFrame):
    """Build user-item matrix and cosine similarity matrix."""
    try:
        user_item = df.pivot_table(
            index='matricule',
            columns='THEME',
            values='SATISFACTION FROID'
        )
        user_means         = user_item.mean(axis=1)
        user_item_centered = user_item.sub(user_means, axis=0).fillna(0)

        logger.info("Computing similarity matrix...")
        sim_matrix = cosine_similarity(user_item_centered.values)
        sim_df     = pd.DataFrame(
            sim_matrix,
            index=user_item.index,
            columns=user_item.index
        )
        logger.info("Similarity matrix ready.")
        return user_item, user_means, sim_df

    except Exception as e:
        logger.error(f"Failed to build similarity matrix: {e}")
        raise


# ─────────────────────────────────────────────
# 3. DEMOGRAPHIC POOL
# ─────────────────────────────────────────────
def get_demographic_pool(
    df, matricule, department, job, already_taken,
    min_pool_size=config.MIN_POOL_SIZE,
    score_seuil=config.SCORE_SEUIL
) -> pd.DataFrame:
    """Return eligible trainings for this employee's demographic profile."""
    try:
        peers = df[
            (df['Intitulé département'] == department) &
            (df['Emploi']               == job) &
            (df['matricule']            != matricule)
        ]
        pool_level = "même dept + même emploi"

        if peers['THEME'].nunique() < min_pool_size:
            peers      = df[
                (df['Intitulé département'] == department) &
                (df['matricule']            != matricule)
            ]
            pool_level = "même département"

        if peers['THEME'].nunique() < min_pool_size:
            peers      = df[df['matricule'] != matricule]
            pool_level = "global"

        peers = peers[~peers['THEME'].isin(already_taken)]

        if peers.empty:
            logger.debug(f"No peers found for {matricule}")
            return pd.DataFrame(
                columns=['THEME', 'score_demo', 'nb_ratings', 'pool_level']
            )

        pool = (
            peers
            .groupby('THEME')['SATISFACTION FROID']
            .agg(score_demo='mean', nb_ratings='count')
            .reset_index()
        )
        pool = pool[pool['score_demo'] >= score_seuil]
        pool['pool_level'] = pool_level

        logger.debug(
            f"[{matricule}] Pool: {pool_level} — {len(pool)} eligible trainings"
        )
        return pool.sort_values('score_demo', ascending=False)

    except Exception as e:
        logger.error(f"Error building demographic pool for {matricule}: {e}")
        return pd.DataFrame(
            columns=['THEME', 'score_demo', 'nb_ratings', 'pool_level']
        )


# ─────────────────────────────────────────────
# 4. CF SCORES
# ─────────────────────────────────────────────
def get_cf_scores(
    matricule, themes_pool, user_item, user_means, sim_df,
    k=config.K_NEIGHBORS
) -> pd.Series:
    """Predict CF scores for trainings in the pool."""
    try:
        if matricule not in sim_df.index:
            logger.debug(f"[{matricule}] Not in similarity matrix — CF skipped")
            return pd.Series(dtype=float)

        sim_vec   = sim_df.loc[matricule].drop(index=matricule, errors='ignore')
        neighbors = sim_vec.sort_values(ascending=False).head(k)
        neighbors = neighbors[neighbors > 0]

        if len(neighbors) < 1:
            logger.debug(f"[{matricule}] No positive neighbors found")
            return pd.Series(dtype=float)

        user_mean        = user_means.loc[matricule]
        neighbor_ratings = user_item.loc[neighbors.index, :]
        neighbor_means   = user_means.loc[neighbors.index]
        weights          = neighbors.values

        themes_in_matrix = [t for t in themes_pool
                            if t in neighbor_ratings.columns]
        if not themes_in_matrix:
            return pd.Series(dtype=float)

        neighbor_ratings = neighbor_ratings[themes_in_matrix]

        weighted_num = np.zeros(len(themes_in_matrix))
        weighted_den = np.zeros(len(themes_in_matrix))

        for i, w in enumerate(weights):
            row        = neighbor_ratings.iloc[i].values
            neigh_mean = neighbor_means.iloc[i]
            mask       = ~np.isnan(row)
            weighted_num[mask] += w * (row[mask] - neigh_mean)
            weighted_den[mask] += abs(w)

        correction = np.where(
            weighted_den > 0, weighted_num / weighted_den, np.nan
        )
        pred = np.clip(user_mean + correction, 0, 100)
        return pd.Series(pred, index=themes_in_matrix)

    except Exception as e:
        logger.error(f"CF scoring failed for {matricule}: {e}")
        return pd.Series(dtype=float)


# ─────────────────────────────────────────────
# 5. HYBRID SCORE
# ─────────────────────────────────────────────
def hybrid_score(
    pool_df, cf_scores, weight=config.HYBRID_WEIGHT
) -> pd.DataFrame:
    """Combine demographic and CF scores into a final ranking."""
    try:
        result = pool_df.copy().set_index('THEME')

        s_min = result['score_demo'].min()
        s_max = result['score_demo'].max()
        result['score_demo_norm'] = (
            (result['score_demo'] - s_min) / (s_max - s_min) * 100
            if s_max > s_min else 100.0
        )

        result['score_cf'] = cf_scores.reindex(result.index)
        has_cf             = result['score_cf'].notna()

        result.loc[has_cf, 'score_final'] = (
            weight       * result.loc[has_cf, 'score_cf'] +
            (1 - weight) * result.loc[has_cf, 'score_demo_norm']
        )
        result.loc[~has_cf, 'score_final'] = (
            result.loc[~has_cf, 'score_demo_norm']
        )
        return result.sort_values('score_final', ascending=False)

    except Exception as e:
        logger.error(f"Hybrid scoring failed: {e}")
        raise


# ─────────────────────────────────────────────
# 6. RECOMMENDER CLASS
#    Encapsulates state — safe to instantiate once
# ─────────────────────────────────────────────
class TrainingRecommender:

    def __init__(self, data_path: str = config.INPUT_PATH):
        self.df                            = load_data(data_path)
        self.user_item, self.user_means, self.sim_df = build_similarity_matrix(self.df)
        self.classe_map = (
            self.df.drop_duplicates('THEME')
            .set_index('THEME')['CLASSE']
        )
        self.known_matricules = set(self.df['matricule'].unique())

    # ── Public API ────────────────────────────
    def recommend(
        self,
        matricule: str,
        department: str = None,
        job: str = None,
        top_n: int = config.TOP_N,
        k: int = config.K_NEIGHBORS
    ) -> pd.DataFrame:
        """
        Return top_n training recommendations for an employee.
        Returns an empty DataFrame if no recommendations available.
        """
        matricule = str(matricule).strip()

        try:
            emp = self.df[self.df['matricule'] == matricule]
            if not emp.empty:
                department = department or emp.iloc[0]['Intitulé département']
                job        = job        or emp.iloc[0]['Emploi']

            department = str(department or 'UNKNOWN').upper().strip()
            job        = str(job        or 'UNKNOWN').upper().strip()

            logger.info(
                f"Recommending for {matricule} | dept={department} | job={job}"
            )

            already_taken = (
                self.user_item.loc[matricule].dropna().index.tolist()
                if matricule in self.user_item.index else []
            )

            pool = get_demographic_pool(
                self.df, matricule, department, job, already_taken
            )
            if pool.empty:
                logger.warning(f"No eligible pool for {matricule}")
                return pd.DataFrame()

            cf_scores = get_cf_scores(
                matricule, pool['THEME'].tolist(),
                self.user_item, self.user_means, self.sim_df, k=k
            )
            ranked = hybrid_score(pool, cf_scores)
            top    = ranked.head(top_n).reset_index()

            result = pd.DataFrame({
                'THEME'              : top['THEME'],
                'CLASSE'             : top['THEME'].map(self.classe_map),
                'Score final'        : top['score_final'].round(1),
                'Score froid groupe' : top['score_demo'].round(1),
                'Nb ratings'         : top['nb_ratings'].astype(int)
            })

            logger.info(
                f"Returned {len(result)} recommendations for {matricule}"
            )
            return result

        except Exception as e:
            logger.error(f"recommend() failed for {matricule}: {e}")
            return pd.DataFrame()

    def suggest_matricule(self, partial: str) -> list:
        return [m for m in self.known_matricules
                if partial.lower() in m.lower()][:5]


# ─────────────────────────────────────────────
# 7. EVALUATION
# ─────────────────────────────────────────────
def evaluate(
    recommender: TrainingRecommender,
    top_n=config.TOP_N,
    k=config.K_NEIGHBORS
):
    logger.info("Starting offline evaluation...")
    df = recommender.df

    hits          = 0
    precision_sum = 0
    ndcg_scores   = []
    evaluated     = 0
    skipped       = 0
    mode_cf = mode_demo = 0

    for matricule, group in df.groupby('matricule'):
        try:
            if len(group) < 3:
                skipped += 1
                continue

            dept = group.iloc[0]['Intitulé département']
            job  = group.iloc[0]['Emploi']

            best_idx     = group['SATISFACTION FROID'].idxmax()
            hidden_theme = group.loc[best_idx, 'THEME']
            already_taken = [t for t in group['THEME'].tolist()
                             if t != hidden_theme]

            pool = get_demographic_pool(
                df, matricule, dept, job,
                already_taken + [hidden_theme]
            )

            hidden_row = df[
                (df['THEME']     == hidden_theme) &
                (df['matricule'] != matricule)
            ]
            if hidden_row.empty:
                skipped += 1
                continue

            hidden_score = hidden_row['SATISFACTION FROID'].mean()
            if hidden_score < config.SCORE_SEUIL:
                skipped += 1
                continue

            hidden_pool_row = pd.DataFrame([{
                'THEME'      : hidden_theme,
                'score_demo' : hidden_score,
                'nb_ratings' : len(hidden_row),
                'pool_level' : 'eval'
            }])
            pool = pd.concat([pool, hidden_pool_row], ignore_index=True)

            cf_scores = get_cf_scores(
                matricule, pool['THEME'].tolist(),
                recommender.user_item, recommender.user_means,
                recommender.sim_df, k=k
            )
            cf_active = cf_scores.notna().sum() > 0

            ranked   = hybrid_score(pool, cf_scores)
            top_recs = ranked.head(top_n).index.tolist()

            evaluated += 1
            mode_cf   += int(cf_active)
            mode_demo += int(not cf_active)

            hit            = 1 if hidden_theme in top_recs else 0
            hits          += hit
            precision_sum += sum(1 for t in top_recs
                                 if t == hidden_theme) / top_n
            dcg = sum(1 / np.log2(i + 2)
                      for i, t in enumerate(top_recs)
                      if t == hidden_theme)
            ndcg_scores.append(dcg / (1 / np.log2(2)))

        except Exception as e:
            logger.warning(f"Eval skipped for {matricule}: {e}")
            skipped += 1

    hit_rate  = hits / evaluated if evaluated else 0
    precision = precision_sum / evaluated if evaluated else 0
    avg_ndcg  = np.mean(ndcg_scores) if ndcg_scores else 0

    logger.info(f"Evaluated: {evaluated} | Skipped: {skipped}")
    logger.info(f"Hit Rate @{top_n}  : {hit_rate:.4f} ({hit_rate*100:.2f}%)")
    logger.info(f"Precision @{top_n} : {precision:.4f} ({precision*100:.2f}%)")
    logger.info(f"NDCG @{top_n}      : {avg_ndcg:.4f} ({avg_ndcg*100:.2f}%)")

    return {
        'evaluated' : evaluated,
        'skipped'   : skipped,
        'hit_rate'  : hit_rate,
        'precision' : precision,
        'ndcg'      : avg_ndcg,
        'mode_cf'   : mode_cf,
        'mode_demo' : mode_demo,
    }




# ─────────────────────────────────────────────
# 9. MAIN
# ─────────────────────────────────────────────
if __name__ == "__main__":
    recommender = TrainingRecommender()
    evaluate(recommender)
    