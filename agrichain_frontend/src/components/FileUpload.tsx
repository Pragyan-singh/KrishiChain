// src/components/FileUpload.tsx
import React, { useState, useRef } from "react";

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  onRemove: () => void;
  selectedFile: File | null;
  accept?: string;
  maxSize?: number; // in MB
  label?: string;
}

export default function FileUpload({ 
  onFileSelect, 
  onRemove, 
  selectedFile, 
  accept = "image/*,video/*",
  maxSize = 10,
  label = "Upload File"
}: FileUploadProps) {
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleFile = (file: File) => {
    setError("");
    
    // Check file size
    if (file.size > maxSize * 1024 * 1024) {
      setError(`File size must be less than ${maxSize}MB`);
      return;
    }

    // Check file type
    const validTypes = accept.split(',').map(type => type.trim());
    const isValidType = validTypes.some(type => {
      if (type.endsWith('/*')) {
        return file.type.startsWith(type.slice(0, -1));
      }
      return file.type === type;
    });

    if (!isValidType) {
      setError(`Invalid file type. Accepted types: ${accept}`);
      return;
    }

    onFileSelect(file);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getFileIcon = (file: File) => {
    if (file.type.startsWith('image/')) return '🖼️';
    if (file.type.startsWith('video/')) return '🎥';
    return '📄';
  };

  return (
    <div style={{ marginBottom: "1rem" }}>
      <label style={{ display: "block", marginBottom: "0.5rem", fontWeight: "500" }}>
        {label}:
      </label>
      
      {!selectedFile ? (
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: `2px dashed ${dragActive ? "#3b82f6" : "#d1d5db"}`,
            borderRadius: "8px",
            padding: "2rem",
            textAlign: "center",
            cursor: "pointer",
            backgroundColor: dragActive ? "#f0f9ff" : "#fafafa",
            transition: "all 0.2s"
          }}
        >
          <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>
            {dragActive ? "📁" : "📤"}
          </div>
          <div style={{ fontWeight: "500", marginBottom: "0.25rem" }}>
            {dragActive ? "Drop file here" : "Click to upload or drag and drop"}
          </div>
          <div style={{ fontSize: "0.875rem", color: "#6b7280" }}>
            {accept} (max {maxSize}MB)
          </div>
        </div>
      ) : (
        <div style={{
          border: "1px solid #d1d5db",
          borderRadius: "8px",
          padding: "1rem",
          backgroundColor: "#f9fafb",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between"
        }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <span style={{ fontSize: "1.5rem", marginRight: "0.75rem" }}>
              {getFileIcon(selectedFile)}
            </span>
            <div>
              <div style={{ fontWeight: "500" }}>{selectedFile.name}</div>
              <div style={{ fontSize: "0.875rem", color: "#6b7280" }}>
                {formatFileSize(selectedFile.size)}
              </div>
            </div>
          </div>
          <button
            onClick={onRemove}
            style={{
              padding: "0.5rem",
              backgroundColor: "#ef4444",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer"
            }}
          >
            Remove
          </button>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileInput}
        style={{ display: "none" }}
      />

      {error && (
        <div style={{
          marginTop: "0.5rem",
          padding: "0.5rem",
          backgroundColor: "#fef2f2",
          borderRadius: "4px",
          color: "#dc2626",
          fontSize: "0.875rem"
        }}>
          {error}
        </div>
      )}
    </div>
  );
}
