"""
Document processing API routes
"""
from fastapi import APIRouter, HTTPException, UploadFile, File, Form
import asyncio
import sys
import os
import logging
from typing import List

logger = logging.getLogger(__name__)

# Add parent directory to path
sys.path.append(os.path.join(os.path.dirname(__file__), '../../'))

from api.models.schemas import (
    DocumentQueryRequest, DocumentQueryResponse,
    ClearDocumentsRequest, ClearDocumentsResponse,
    DocumentUploadResponse, ImageAnalysisRequest, ImageAnalysisResponse,
    RemoveFileRequest, RemoveFileResponse
)
from api.core.chain_manager import get_rag_chain, get_audio_handler
from api.core import chain_manager

router = APIRouter()

@router.post("/upload", response_model=DocumentUploadResponse)
async def upload_document(
    file: UploadFile = File(...),
    session_id: str = Form(...),
    api_key: str = Form(...)
):
    """
    Upload and process a document
    """
    try:
        # Get RAG chain
        rag_chain = get_rag_chain(api_key, session_id)

        # Read file content asynchronously
        file_content = await file.read()

        # Create a wrapper object that works with the processor
        class FileWrapper:
            def __init__(self, content, filename, content_type):
                self.content = content
                self.filename = filename
                self.name = filename  # Add name attribute for Streamlit compatibility
                self.content_type = content_type

            def read(self):
                return self.content

            def getvalue(self):
                return self.content

        wrapped_file = FileWrapper(file_content, file.filename, file.content_type)

        # Process the file
        success = await asyncio.to_thread(rag_chain.process_file, wrapped_file, session_id)

        if success:
            return DocumentUploadResponse(
                success=True,
                message="Document uploaded and processed successfully",
                filename=file.filename
            )
        else:
            raise HTTPException(status_code=400, detail="Failed to process document")

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/query", response_model=DocumentQueryResponse)
async def query_documents(request: DocumentQueryRequest):
    """
    Query processed documents
    """
    try:
        # Get RAG chain
        rag_chain = get_rag_chain(request.api_key, request.session_id)

        # Query documents
        results = rag_chain.document_processor.query_documents(
            query=request.query,
            session_id=request.session_id,
            k=request.k
        )

        return DocumentQueryResponse(
            results=results,
            count=len(results)
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/clear", response_model=ClearDocumentsResponse)
async def clear_documents(request: ClearDocumentsRequest):
    """
    Clear all documents for a session
    """
    try:
        # Clear from all RAG chain instances
        cleared = False
        for key in list(chain_manager.rag_chains.keys()):
            if key.startswith(request.session_id):
                rag_chain = chain_manager.rag_chains[key]
                rag_chain.clear_documents(request.session_id)
                cleared = True

        return ClearDocumentsResponse(
            success=cleared,
            message="Documents cleared successfully" if cleared else "No documents found"
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/remove", response_model=RemoveFileResponse)
async def remove_file(request: RemoveFileRequest):
    """
    Remove a specific file (image, document, audio, or text) from a session
    """
    try:
        # Get RAG chain
        rag_chain = get_rag_chain(request.api_key, request.session_id)
        
        # Try to remove as image first
        image_removed = await asyncio.to_thread(
            rag_chain.document_processor.vision_processor.remove_image,
            request.session_id,
            request.filename
        )
        
        if image_removed:
            return RemoveFileResponse(
                success=True,
                message=f"Image {request.filename} removed successfully"
            )
        
        # Try to remove as audio file
        audio_handler = get_audio_handler(request.api_key, request.session_id)
        audio_removed = await asyncio.to_thread(
            audio_handler.remove_audio,
            request.session_id,
            request.filename
        )
        
        if audio_removed:
            return RemoveFileResponse(
                success=True,
                message=f"Audio file {request.filename} removed successfully"
            )
        
        # Try to remove as document (includes text files, PDFs, etc.)
        doc_removed = await asyncio.to_thread(
            rag_chain.document_processor.remove_document,
            request.session_id,
            request.filename
        )
        
        if doc_removed:
            return RemoveFileResponse(
                success=True,
                message=f"Document {request.filename} removed successfully"
            )
        
        # File not found - return 404
        raise HTTPException(
            status_code=404,
            detail=f"File {request.filename} not found for session {request.session_id}"
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error removing file: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/analyze-images", response_model=ImageAnalysisResponse)
async def analyze_images(request: ImageAnalysisRequest):
    """
    Analyze images for a session
    """
    try:
        # Get RAG chain
        rag_chain = get_rag_chain(request.api_key, request.session_id)

        # Analyze images
        analysis = await asyncio.to_thread(
            rag_chain.document_processor.vision_processor.analyze_images,
            request.session_id,
            request.query
        )

        return ImageAnalysisResponse(
            analysis=analysis,
            count=len(analysis)
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/has-documents/{session_id}")
async def has_documents(session_id: str, api_key: str):
    """
    Check if session has documents
    """
    try:
        # Check if any RAG chain exists for this session
        for key in chain_manager.rag_chains.keys():
            if key.startswith(session_id):
                rag_chain = chain_manager.rag_chains[key]
                has_docs = rag_chain.has_documents_for_session(session_id)
                return {"has_documents": has_docs}

        return {"has_documents": False}

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
