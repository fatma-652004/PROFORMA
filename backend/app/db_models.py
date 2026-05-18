from sqlalchemy import (
    Column, Integer, String, Text, Date, DateTime,
    ForeignKey, Boolean
)
from sqlalchemy.orm import relationship
from datetime import datetime

from app.database import Base

# ─────────────────────────────────────────────
# Lookup / reference tables
# ─────────────────────────────────────────────

class Type(Base):
    __tablename__ = "type"

    id_type   = Column(String, primary_key=True)
    name_type = Column(String(100), nullable=False)

    actions = relationship("Action", back_populates="type_")

class Nature(Base):
    __tablename__ = "nature"

    id_nature   = Column(String, primary_key=True)
    name_nature = Column(String(100), nullable=False)

    actions = relationship("Action", back_populates="nature")
    f1_records   = relationship("F001",back_populates="nature")


class Class(Base):
    __tablename__ = "class"

    id_class   = Column(String, primary_key=True)
    name_class = Column(String(100), nullable=False)

    actions = relationship("Action", back_populates="class_")

class Organism(Base):
    __tablename__ = "organism"

    id_organism       = Column(String, primary_key=True)
    name_organism     = Column(String(150), nullable=False)
    email_organism    = Column(String(150))
    organism_location = Column(String(255))

    actions = relationship("Action", back_populates="organism")


# ─────────────────────────────────────────────
# Organisational structure
# ─────────────────────────────────────────────

class Direction(Base):
    __tablename__ = "direction"

    id_direction       = Column(String, primary_key=True)
    name_direction     = Column(String(150), nullable=False)
    direction_location = Column(String(255))

    departments = relationship("Department", back_populates="direction")
    employees   = relationship("Employee", back_populates="direction")


class Department(Base):
    __tablename__ = "department"

    id_department   = Column(String, primary_key=True)
    name_department = Column(String(150), nullable=False)
    id_manager      = Column(String, ForeignKey("employee.id_emp"), nullable=True)
    id_direction    = Column(String, ForeignKey("direction.id_direction"), nullable=False)

    direction  = relationship("Direction", back_populates="departments")
    manager    = relationship("Employee", foreign_keys=[id_manager])
    employees  = relationship(
        "Employee",
        back_populates="department",
        foreign_keys="Employee.id_department",
    )


# ─────────────────────────────────────────────
# Employee & Profile
# ─────────────────────────────────────────────

class Employee(Base):
    __tablename__ = "employee"

    id_emp        = Column(String, primary_key=True)
    name_emp      = Column(String(150), nullable=False)
    occupation    = Column(String(150))
    id_superior   = Column(String, ForeignKey("employee.id_emp"), nullable=True)
    id_department = Column(String, ForeignKey("department.id_department"), nullable=True)
    id_direction  = Column(String, ForeignKey("direction.id_direction"), nullable=True)
    created_at    = Column(DateTime)

    # self-referential: employee → superior
    superior      = relationship("Employee", remote_side=[id_emp], foreign_keys=[id_superior])
    subordinates  = relationship("Employee", back_populates="superior", foreign_keys=[id_superior])

    department    = relationship("Department", back_populates="employees", foreign_keys=[id_department])
    direction     = relationship("Direction",  back_populates="employees")
    profile       = relationship("Profile",    back_populates="employee", uselist=False)

    participations_as_emp      = relationship("Participate", back_populates="employee",  foreign_keys="Participate.id_emp")
    participations_as_superior = relationship("Participate", back_populates="superior",  foreign_keys="Participate.id_superior")
    f001_records               = relationship("F001",back_populates="employee")
    training_suggestions       = relationship("TrainingSuggestion", back_populates="employee")
    training_invitation = relationship("TrainingInvitation", back_populates="employee")


class Profile(Base):
    """Keycloak-linked profile (one per employee)."""
    __tablename__ = "profile"

    id_emp      = Column(String, ForeignKey("employee.id_emp"), primary_key=True)
    role_emp    = Column(String(100))
    email_emp     = Column(String(150), unique=True)
    password     = Column(String(150))



    employee = relationship("Employee", back_populates="profile")


# Specialised role sub-types (single-table or joined — kept as
# separate tables here to match the diagram's inheritance arrows)
class Director(Base):
    __tablename__ = "director"
    id_emp = Column(String, ForeignKey("employee.id_emp"), primary_key=True)
    employee = relationship("Employee")


class TrainingManager(Base):
    __tablename__ = "training_manager"
    id_emp = Column(String, ForeignKey("employee.id_emp"), primary_key=True)
    employee = relationship("Employee")


class HRManager(Base):
    __tablename__ = "hr_manager"
    id_emp = Column(String, ForeignKey("employee.id_emp"), primary_key=True)
    employee = relationship("Employee")


# ─────────────────────────────────────────────
# Training action
# ─────────────────────────────────────────────

class Action(Base):
    __tablename__ = "training"

    id_action       = Column(String, primary_key=True)
    id_type         = Column(String, ForeignKey("type.id_type"),         nullable=False)
    id_nature       = Column(String, ForeignKey("nature.id_nature"),     nullable=False)
    id_class        = Column(String, ForeignKey("class.id_class"),       nullable=False)
    id_organism     = Column(String, ForeignKey("organism.id_organism"), nullable=False)
    start_date      = Column(Date)
    end_date        = Column(Date)
    action_location = Column(String(255))
    action_theme    = Column(String(255))
    action_desc     = Column(Text)

    type_       = relationship("Type",     back_populates="actions")
    nature      = relationship("Nature",   back_populates="actions")
    class_      = relationship("Class",    back_populates="actions")
    organism    = relationship("Organism", back_populates="actions")

    participations = relationship("Participate", back_populates="action")
    training_invitation = relationship("TrainingInvitation", back_populates="action")



# ─────────────────────────────────────────────
# Participation
# ─────────────────────────────────────────────

class Participate(Base):
    __tablename__ = "participate"

    id_participation = Column(String, primary_key=True)
    id_emp           = Column(String, ForeignKey("employee.id_emp"),    nullable=False)
    id_superior      = Column(String, ForeignKey("employee.id_emp"),    nullable=True)
    id_action        = Column(String, ForeignKey("training.id_action"),   nullable=False)

    employee  = relationship("Employee",  back_populates="participations_as_emp",      foreign_keys=[id_emp])
    superior  = relationship("Employee",  back_populates="participations_as_superior", foreign_keys=[id_superior])
    action    = relationship("Action",    back_populates="participations")

    f004 = relationship("F004", back_populates="participate", uselist=False)
    f008   = relationship("F008", back_populates="participate", uselist=False)


# ─────────────────────────────────────────────
# Training Invitation
# ─────────────────────────────────────────────

class TrainingInvitation(Base):
    __tablename__ = "training_invitation"

    id_training_invitation = Column(String, primary_key=True)
    id_emp  = Column(String, ForeignKey("employee.id_emp"))
    id_action  = Column(String, ForeignKey("training.id_action"))
    id_participation   = Column(String, ForeignKey("participate.id_participation"))
    invitation_status = Column(String)
    
    action = relationship("Action", back_populates="training_invitation")
    employee = relationship("Employee", back_populates="training_invitation")

# ─────────────────────────────────────────────
# F001 & Training Suggestion
# ─────────────────────────────────────────────

class F001(Base):
    __tablename__ = "f001"

    id_f001            = Column(String, primary_key=True)
    id_emp             = Column(String, ForeignKey("employee.id_emp"), nullable=False)
    director_signature = Column(String(255))
    superior_notice    = Column(Text)
    f1_status = Column(Integer)
    treated    = Column(Boolean)
    year = Column(Integer)
    natute  = Column(String, ForeignKey("nature.id_nature"), nullable=False)

    employee            = relationship("Employee", back_populates="f001_records")
    training_suggestions = relationship("TrainingSuggestion",back_populates="f001",lazy="selectin",cascade="all, delete-orphan" )
    nature            = relationship("Nature", back_populates="f1_records")

class TrainingSuggestion(Base):
    __tablename__ = "training_suggestion"

    id_sugg        = Column(String, primary_key=True)
    id_f001        = Column(String, ForeignKey("f001.id_f001"),        nullable=False)
    id_emp         = Column(String, ForeignKey("employee.id_emp"),     nullable=False)
    theme          = Column(String(255))
    objective      = Column(Text)
    expected_result = Column(Text)
    acceptance = Column(Boolean)

    f001     = relationship("F001",     back_populates="training_suggestions")
    employee = relationship("Employee", back_populates="training_suggestions")


# ─────────────────────────────────────────────
# Instant Evaluation  (F004 – immediately after action)
# ─────────────────────────────────────────────

class F004(Base):
    __tablename__ = "f004"

    id_f004          = Column(String, primary_key=True)
    id_participation = Column(String, ForeignKey("participate.id_participation"), nullable=False, unique=True)
    status1           = Column(Integer)
    status2           = Column(Integer)
    created_at       = Column(DateTime, default=datetime.utcnow)
    unique_token     = Column(String(255), unique=True)

    participate       = relationship("Participate",      back_populates="f004")
    participant_response = relationship("ParticipantResponse", back_populates="f004")
    superior_response   = relationship("SuperiorResponse",     back_populates="f004")


class ParticipantResponse(Base):
    __tablename__ = "participant_response"

    id                 = Column(String, primary_key=True)
    id_f004            = Column(String, ForeignKey("f004.id_f004"), nullable=False, unique=True)
    content_eval       = Column(Integer)
    animator_eval      = Column(Integer)
    support_eval       = Column(Integer)
    atmosphere_eval    = Column(Integer)
    documentation_eval = Column(Integer)
    satisfaction_degree = Column(Integer)
    suggestion         = Column(Text)
    signature          = Column(String(255))

    f004 = relationship("F004", back_populates="participant_response")


class SuperiorResponse(Base):
    __tablename__ = "superior_response"

    id            = Column(String, primary_key=True)
    id_f004       = Column(String, ForeignKey("f004.id_f004"), nullable=False, unique=True)
    sup_feedback  = Column(Text)
    signature_sup = Column(String(255))

    f004 = relationship("F004", back_populates="superior_response")


# ─────────────────────────────────────────────
# Later Evaluation  (F008 – after some time)
# ─────────────────────────────────────────────

class F008(Base):
    __tablename__ = "f008"

    id_f008          = Column(String, primary_key=True)
    id_participation = Column(String, ForeignKey("participate.id_participation"), nullable=False, unique=True)
    status           = Column(Integer)
    created_at       = Column(DateTime, default=datetime.utcnow)
    unique_token     = Column(String(255), unique=True)

    participate          = relationship("Participate",        back_populates="f008")
    acquired_skills_eval   = relationship("AcquiredSkillsEvaluation", back_populates="f008" )
    transfer_eval          = relationship("TransferEvaluation",        back_populates="f008")
    relevance_eval         = relationship("RelevanceEvaluation",       back_populates="f008")


class AcquiredSkillsEvaluation(Base):
    __tablename__ = "acquired_skills_evaluation"

    id                    = Column(String, primary_key=True)
    id_f008               = Column(String, ForeignKey("f008.id_f008"), nullable=False, unique=True)
    mastering_tasks       = Column(Integer)
    skill_acquirement     = Column(Integer)
    old_skills_reinforcement = Column(Integer)

    f008 = relationship("F008", back_populates="acquired_skills_eval")


class TransferEvaluation(Base):
    __tablename__ = "transfer_evaluation"

    id               = Column(String, primary_key=True)
    id_f008          = Column(String, ForeignKey("f008.id_f008"), nullable=False, unique=True)
    training_transfer = Column(Integer)
    impact_tasks     = Column(Integer)
    impact_spirit    = Column(Integer)

    f008 = relationship("F008", back_populates="transfer_eval")


class RelevanceEvaluation(Base):
    __tablename__ = "relevance_evaluation"

    id                            = Column(String, primary_key=True)
    id_f008                       = Column(String, ForeignKey("f008.id_f008"), nullable=False, unique=True)
    improvement_operational_skills = Column(Integer)
    improvement_motivation        = Column(Integer)
    old_skills_reinforcement      = Column(Integer)

    f008 = relationship("F008", back_populates="relevance_eval")

    