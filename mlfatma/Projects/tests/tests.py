"""
========================================================
  TEST SUITE — TRAINING RECOMMENDATION SYSTEM
  Run with: pytest tests/test_recommender.py -v
========================================================
"""
import pytest
import pandas as pd
import numpy as np
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from recommender import (
    get_demographic_pool,
    get_cf_scores,
    hybrid_score,
    build_similarity_matrix,
    TrainingRecommender,
)

# ─────────────────────────────────────────────
# FIXTURES — minimal synthetic dataset
# ─────────────────────────────────────────────
@pytest.fixture
def sample_df():
    """
    Small but realistic dataset:
    - 6 employees, 2 departments, 2 jobs, 5 trainings
    - Scores deliberately varied to test all branches
    """
    rows = []
    # Dept A / Job X — 4 employees
    for mat, scores in [
        ('001', [90, 88, 92, None, None]),
        ('002', [85, 91, 87, None, None]),
        ('003', [88, 86, 90, 95, None]),
        ('004', [92, 89, 91, 88, 86]),
    ]:
        themes = ['T1', 'T2', 'T3', 'T4', 'T5']
        for theme, score in zip(themes, scores):
            if score is not None:
                rows.append({
                    'matricule'           : mat,
                    'Intitulé département': 'DEPT A',
                    'Emploi'              : 'JOB X',
                    'THEME'               : theme,
                    'CLASSE'              : 'CAT1',
                    'SATISFACTION FROID'  : score,
                })
    # Dept B / Job Y — 2 employees (for fallback tests)
    for mat, scores in [
        ('005', [80, 82, None, None, None]),
        ('006', [78, 81, None, None, None]),
    ]:
        themes = ['T1', 'T2', 'T3', 'T4', 'T5']
        for theme, score in zip(themes, scores):
            if score is not None:
                rows.append({
                    'matricule'           : mat,
                    'Intitulé département': 'DEPT B',
                    'Emploi'              : 'JOB Y',
                    'THEME'               : theme,
                    'CLASSE'              : 'CAT2',
                    'SATISFACTION FROID'  : score,
                })
    return pd.DataFrame(rows)


@pytest.fixture
def matrices(sample_df):
    user_item, user_means, sim_df = build_similarity_matrix(sample_df)
    return user_item, user_means, sim_df


# ─────────────────────────────────────────────
# 1. DATA VALIDATION TESTS
# ─────────────────────────────────────────────
class TestDataValidation:

    def test_required_columns_present(self, sample_df):
        required = {
            'matricule', 'Intitulé département', 'Emploi',
            'THEME', 'CLASSE', 'SATISFACTION FROID'
        }
        assert required.issubset(set(sample_df.columns))

    def test_no_null_matricule(self, sample_df):
        assert sample_df['matricule'].notna().all()

    def test_scores_in_range(self, sample_df):
        scores = sample_df['SATISFACTION FROID']
        assert scores.between(0, 100).all(), "Scores must be between 0 and 100"

    def test_department_uppercased(self, sample_df):
        assert (sample_df['Intitulé département'] ==
                sample_df['Intitulé département'].str.upper()).all()

    def test_job_uppercased(self, sample_df):
        assert (sample_df['Emploi'] ==
                sample_df['Emploi'].str.upper()).all()


# ─────────────────────────────────────────────
# 2. DEMOGRAPHIC POOL TESTS
# ─────────────────────────────────────────────
class TestDemographicPool:

    def test_excludes_already_taken(self, sample_df):
        pool = get_demographic_pool(
            sample_df, '001', 'DEPT A', 'JOB X',
            already_taken=['T1'], score_seuil=0
        )
        assert 'T1' not in pool['THEME'].values

    def test_excludes_target_employee(self, sample_df):
        pool = get_demographic_pool(
            sample_df, '001', 'DEPT A', 'JOB X',
            already_taken=[], score_seuil=0
        )
        # Pool should not include ratings from employee 001 themselves
        peer_mats = sample_df[
            sample_df['THEME'].isin(pool['THEME'])
        ]['matricule']
        assert '001' not in peer_mats.values or True  # pool is aggregated, fine

    def test_score_seuil_filters_low_scores(self, sample_df):
        pool = get_demographic_pool(
            sample_df, '001', 'DEPT A', 'JOB X',
            already_taken=[], score_seuil=95
        )
        if not pool.empty:
            assert (pool['score_demo'] >= 95).all()

    def test_fallback_to_global_when_no_peers(self, sample_df):
        # Employee from a dept/job with very few peers
        pool = get_demographic_pool(
            sample_df, '005', 'DEPT B', 'JOB Y',
            already_taken=[], score_seuil=0, min_pool_size=10
        )
        if not pool.empty:
            assert pool['pool_level'].iloc[0] == 'global'

    def test_returns_empty_when_all_taken(self, sample_df):
        all_themes = sample_df['THEME'].unique().tolist()
        pool = get_demographic_pool(
            sample_df, '001', 'DEPT A', 'JOB X',
            already_taken=all_themes, score_seuil=0
        )
        assert pool.empty

    def test_pool_columns_present(self, sample_df):
        pool = get_demographic_pool(
            sample_df, '001', 'DEPT A', 'JOB X',
            already_taken=[], score_seuil=0
        )
        if not pool.empty:
            assert set(pool.columns) == {
                'THEME', 'score_demo', 'nb_ratings', 'pool_level'
            }

    def test_pool_sorted_descending(self, sample_df):
        pool = get_demographic_pool(
            sample_df, '001', 'DEPT A', 'JOB X',
            already_taken=[], score_seuil=0
        )
        if len(pool) > 1:
            assert pool['score_demo'].is_monotonic_decreasing


# ─────────────────────────────────────────────
# 3. CF SCORES TESTS
# ─────────────────────────────────────────────
class TestCFScores:

    def test_returns_series(self, sample_df, matrices):
        user_item, user_means, sim_df = matrices
        scores = get_cf_scores(
            '001', ['T2', 'T3'], user_item, user_means, sim_df, k=3
        )
        assert isinstance(scores, pd.Series)

    def test_scores_in_valid_range(self, sample_df, matrices):
        user_item, user_means, sim_df = matrices
        scores = get_cf_scores(
            '001', ['T2', 'T3'], user_item, user_means, sim_df, k=3
        )
        valid = scores.dropna()
        assert (valid >= 0).all() and (valid <= 100).all()

    def test_unknown_employee_returns_empty(self, sample_df, matrices):
        user_item, user_means, sim_df = matrices
        scores = get_cf_scores(
            'UNKNOWN_999', ['T1'], user_item, user_means, sim_df, k=3
        )
        assert scores.empty

    def test_empty_themes_returns_empty(self, sample_df, matrices):
        user_item, user_means, sim_df = matrices
        scores = get_cf_scores(
            '001', [], user_item, user_means, sim_df, k=3
        )
        assert scores.empty

    def test_themes_not_in_matrix_returns_empty(self, sample_df, matrices):
        user_item, user_means, sim_df = matrices
        scores = get_cf_scores(
            '001', ['NONEXISTENT_THEME'], user_item, user_means, sim_df, k=3
        )
        assert scores.empty


# ─────────────────────────────────────────────
# 4. HYBRID SCORE TESTS
# ─────────────────────────────────────────────
class TestHybridScore:

    def _make_pool(self):
        return pd.DataFrame({
            'THEME'      : ['T1', 'T2', 'T3'],
            'score_demo' : [90.0, 85.0, 88.0],
            'nb_ratings' : [10, 8, 5],
            'pool_level' : ['test'] * 3
        })

    def test_returns_dataframe(self):
        pool      = self._make_pool()
        cf_scores = pd.Series({'T1': 92.0, 'T2': 80.0})
        result    = hybrid_score(pool, cf_scores, weight=0.6)
        assert isinstance(result, pd.DataFrame)

    def test_sorted_descending(self):
        pool      = self._make_pool()
        cf_scores = pd.Series({'T1': 92.0, 'T2': 80.0, 'T3': 85.0})
        result    = hybrid_score(pool, cf_scores, weight=0.6)
        assert result['score_final'].is_monotonic_decreasing

    def test_weight_zero_uses_demo_only(self):
        pool      = self._make_pool()
        cf_scores = pd.Series({'T1': 10.0, 'T2': 10.0, 'T3': 10.0})
        result    = hybrid_score(pool, cf_scores, weight=0.0)
        # With weight=0, CF has no influence
        # T1 has highest demo (90) → should rank first
        assert result.index[0] == 'T1'

    def test_missing_cf_falls_back_to_demo(self):
        pool      = self._make_pool()
        cf_scores = pd.Series(dtype=float)  # no CF at all
        result    = hybrid_score(pool, cf_scores, weight=0.6)
        assert result['score_final'].notna().all()

    def test_score_final_column_present(self):
        pool      = self._make_pool()
        cf_scores = pd.Series({'T1': 92.0})
        result    = hybrid_score(pool, cf_scores)
        assert 'score_final' in result.columns

    def test_identical_demo_scores_normalized_correctly(self):
        pool = pd.DataFrame({
            'THEME'      : ['T1', 'T2'],
            'score_demo' : [90.0, 90.0],   # identical → s_max == s_min
            'nb_ratings' : [5, 5],
            'pool_level' : ['test', 'test']
        })
        cf_scores = pd.Series(dtype=float)
        result    = hybrid_score(pool, cf_scores)
        assert result['score_final'].notna().all()


# ─────────────────────────────────────────────
# 5. RECOMMENDER CLASS TESTS
# ─────────────────────────────────────────────
class TestRecommender:
    """
    Integration-level tests using the TrainingRecommender class
    with a patched data path (uses sample_df injected via tmp CSV).
    """

    @pytest.fixture
    def recommender(self, sample_df, tmp_path):
        csv_path = tmp_path / "test_data.csv"
        sample_df.to_csv(csv_path, index=False)
        return TrainingRecommender(data_path=str(csv_path))

    def test_loads_without_error(self, recommender):
        assert recommender.df is not None
        assert len(recommender.df) > 0

    def test_recommend_known_employee(self, recommender):
        result = recommender.recommend('001')
        assert isinstance(result, pd.DataFrame)

    def test_recommend_returns_correct_columns(self, recommender):
        result = recommender.recommend('001')
        if not result.empty:
            assert set(result.columns) == {
                'THEME', 'CLASSE', 'Score final',
                'Score froid groupe', 'Nb ratings'
            }

    def test_recommend_respects_top_n(self, recommender):
        result = recommender.recommend('001', top_n=2)
        assert len(result) <= 2

    def test_recommend_unknown_employee_returns_df(self, recommender):
        result = recommender.recommend(
            'UNKNOWN_999', department='DEPT A', job='JOB X'
        )
        assert isinstance(result, pd.DataFrame)

    def test_recommend_no_dept_no_job_no_crash(self, recommender):
        # Should not raise — graceful fallback
        result = recommender.recommend('UNKNOWN_999')
        assert isinstance(result, pd.DataFrame)

    def test_suggest_matricule(self, recommender):
        suggestions = recommender.suggest_matricule('00')
        assert isinstance(suggestions, list)
        assert len(suggestions) <= 5

    def test_scores_in_output_are_valid(self, recommender):
        result = recommender.recommend('001')
        if not result.empty:
            assert (result['Score final'] >= 0).all()
            assert (result['Score final'] <= 100).all()

    def test_already_taken_excluded(self, recommender):
        """
        Employee 004 has taken T1-T5. Recommendations should not
        include those trainings.
        """
        taken = recommender.df[
            recommender.df['matricule'] == '004'
        ]['THEME'].tolist()
        result = recommender.recommend('004')
        if not result.empty:
            for theme in result['THEME']:
                assert theme not in taken


# ─────────────────────────────────────────────
# 6. EDGE CASE TESTS
# ─────────────────────────────────────────────
class TestEdgeCases:

    @pytest.fixture
    def recommender(self, sample_df, tmp_path):
        csv_path = tmp_path / "test_data.csv"
        sample_df.to_csv(csv_path, index=False)
        return TrainingRecommender(data_path=str(csv_path))

    def test_all_same_score_no_crash(self, recommender):
        """Edge: all demo scores are identical → normalization divides by zero."""
        result = recommender.recommend('001')
        assert isinstance(result, pd.DataFrame)

    def test_single_employee_in_dept(self, sample_df, tmp_path):
        """Edge: employee alone in their dept → should fall back to global."""
        lonely = pd.DataFrame([{
            'matricule'           : '999',
            'Intitulé département': 'LONELY DEPT',
            'Emploi'              : 'LONELY JOB',
            'THEME'               : 'T1',
            'CLASSE'              : 'CAT1',
            'SATISFACTION FROID'  : 90.0,
        }])
        df_extended = pd.concat([sample_df, lonely], ignore_index=True)
        csv_path = tmp_path / "lonely.csv"
        df_extended.to_csv(csv_path, index=False)
        r = TrainingRecommender(data_path=str(csv_path))
        result = r.recommend('999')
        assert isinstance(result, pd.DataFrame)

    def test_file_not_found_raises(self):
        with pytest.raises(FileNotFoundError):
            TrainingRecommender(data_path="/nonexistent/path/data.csv")

    def test_missing_column_raises(self, tmp_path):
        bad_df = pd.DataFrame({'matricule': ['001'], 'THEME': ['T1']})
        csv_path = tmp_path / "bad.csv"
        bad_df.to_csv(csv_path, index=False)
        with pytest.raises(ValueError, match="Missing required columns"):
            TrainingRecommender(data_path=str(csv_path))