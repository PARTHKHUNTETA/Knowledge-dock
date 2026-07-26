export const supportedFileTypes = [
  // Documents
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx
  "application/msword", // .doc
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
  "application/vnd.ms-excel", // .xls
  "application/vnd.openxmlformats-officedocument.presentationml.presentation", // .pptx
  "application/vnd.ms-powerpoint", // .ppt
  "application/rtf",
  "application/epub+zip",

  // Text
  "text/plain",
  "text/markdown",
  "text/x-markdown",
  "text/csv",
  "application/json",
];


export const supportedTranscriptTypes = [
  "text/vtt",
  "text/srt",
  "application/x-subrip",
  "application/octet-stream", // common fallback; filter by extension too
  "text/plain",               // some clients send this for .srt/.vtt
];
export const supportedTranscriptExtensions = [".vtt", ".srt"];