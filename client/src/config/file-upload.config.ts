export type FileUploadConfig = {
  DOCUMENT_MAX_UPLOAD_MB: number;
  ALLOWED_FILE_TYPES: string[];
};

const fileUploadConfig: FileUploadConfig = Object.freeze({
  DOCUMENT_MAX_UPLOAD_MB: Number(import.meta.env.VITE_DOCUMENT_MAX_UPLOAD_MB ?? 5),
  ALLOWED_FILE_TYPES: (
    import.meta.env.VITE_ALLOWED_FILE_TYPES ??
    ".pdf,.docx,.txt,.csv,.xlsx,.xls,.xlsm,.xlsb,.ods,.md"
  ).split(","),
});
export default fileUploadConfig;
