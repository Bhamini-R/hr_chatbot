import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime
from backend.db import Base

class FAQ(Base):
    __tablename__ = "faqs"
    id = Column(Integer, primary_key=True, index=True)
    question = Column(String, index=True)
    answer = Column(Text)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class QueryLog(Base):
    __tablename__ = "query_logs"
    id = Column(Integer, primary_key=True, index=True)
    user_query = Column(Text, index=True)
    generated_response = Column(Text)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
