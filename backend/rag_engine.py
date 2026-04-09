import os
from langchain_openai import OpenAIEmbeddings, ChatOpenAI
from langchain_pinecone import PineconeVectorStore
from langchain_core.prompts import ChatPromptTemplate
from langchain_experimental.text_splitter import SemanticChunker
from pypdf import PdfReader
from dotenv import load_dotenv

load_dotenv()

def get_embeddings():
    return OpenAIEmbeddings(model="text-embedding-3-large")

def get_vectorstore():
    index_name = os.getenv("PINECONE_INDEX_NAME", "hr-chatbot")
    return PineconeVectorStore(index_name=index_name, embedding=get_embeddings())

def get_rag_chain():
    from langchain.chains import create_retrieval_chain
    from langchain.chains.combine_documents import create_stuff_documents_chain
    llm = ChatOpenAI(model="gpt-4o", temperature=0.2)
    prompt = ChatPromptTemplate.from_messages([
        ("system", "You are an expert HR Policy assistant. Answer questions clearly based on the provided corporate context. If the context does not contain the answer, explicitly state that you don't know.\n\nContext:\n{context}"),
        ("user", "{input}")
    ])
    document_chain = create_stuff_documents_chain(llm, prompt)
    retriever = get_vectorstore().as_retriever(search_kwargs={"k": 4})
    return create_retrieval_chain(retriever, document_chain)

def process_and_upload_document(file_path: str):
    reader = PdfReader(file_path)
    text = ""
    for page in reader.pages:
        txt = page.extract_text()
        if txt: text += txt + "\n"
        
    text_splitter = SemanticChunker(get_embeddings(), breakpoint_threshold_type="percentile")
    docs = text_splitter.create_documents([text])
    
    if docs:
        get_vectorstore().add_documents(docs)
    return len(docs)
