import os
import shutil
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional
import tempfile

from backend.db import engine, Base, get_db
from backend.models import FAQ, QueryLog
from backend.auth import create_access_token, verify_token, ADMIN_USER, ADMIN_PASS
from backend.rag_engine import get_rag_chain, process_and_upload_document

# Initialize database
Base.metadata.create_all(bind=engine)

app = FastAPI(title="HR Policy RAG Chatbot")

# --- Pydantic Schemas ---
class ChatRequest(BaseModel):
    query: str

class ChatResponse(BaseModel):
    response: str
    
class LoginRequest(BaseModel):
    username: str
    password: str

class FAQBase(BaseModel):
    question: str
    answer: str

class FAQResponse(FAQBase):
    id: int
    class Config:
        orm_mode = True

# --- Public Endpoints ---
@app.post("/api/chat", response_model=ChatResponse)
async def chat(request: ChatRequest, db: Session = Depends(get_db)):
    try:
        chain = get_rag_chain()
        response = chain.invoke({"input": request.query})
        answer_text = response.get("answer", "I could not find an answer.")
    except Exception as e:
        answer_text = f"System Error: Please ensure API keys are configured and valid. Error: {str(e)}"
    
    # Log query
    new_log = QueryLog(user_query=request.query, generated_response=answer_text)
    db.add(new_log)
    db.commit()
    return ChatResponse(response=answer_text)

@app.get("/api/faqs", response_model=List[FAQResponse])
def get_faqs_public(db: Session = Depends(get_db)):
    # Standard users can see all FAQs
    faqs = db.query(FAQ).all()
    return faqs

# --- Admin Endpoints ---
@app.post("/api/admin/login")
def login(req: LoginRequest):
    if req.username == ADMIN_USER and req.password == ADMIN_PASS:
        token = create_access_token({"sub": req.username})
        return {"access_token": token, "token_type": "bearer"}
    raise HTTPException(status_code=401, detail="Invalid credentials")

@app.post("/api/admin/upload_doc")
async def upload_document(file: UploadFile = File(...), username: str = Depends(verify_token)):
    try:
        # Create a temp file to hold the uploaded document
        temp_dir = tempfile.mkdtemp()
        temp_path = os.path.join(temp_dir, file.filename)
        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        chunks = process_and_upload_document(temp_path)
        return {"message": "Document uploaded to Pinecone successfully", "chunks_indexed": chunks}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/admin/queries")
def get_queries(db: Session = Depends(get_db), username: str = Depends(verify_token)):
    logs = db.query(QueryLog).order_by(QueryLog.timestamp.desc()).all()
    return logs

@app.post("/api/admin/faqs", response_model=FAQResponse)
def create_faq(faq: FAQBase, db: Session = Depends(get_db), username: str = Depends(verify_token)):
    new_faq = FAQ(question=faq.question, answer=faq.answer)
    db.add(new_faq)
    db.commit()
    db.refresh(new_faq)
    return new_faq

# Mount static files at root
# It expects the frontend folder to be at ../frontend
current_dir = os.path.dirname(os.path.realpath(__file__))
frontend_dir = os.path.join(os.path.dirname(current_dir), "frontend")
if os.path.exists(frontend_dir):
    app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")
