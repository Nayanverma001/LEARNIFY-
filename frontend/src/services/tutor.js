import api from "./api";

export const askTutor = async (documentId, question, options = {}) => {
  const response = await api.post("/tutor/ask", {
    documentId,
    question,
    mode: options.mode || "topic",
    language: options.language || "Hinglish",
    hintStep: options.hintStep || 1,
  });

  return response.data;
};

export const sendTutorFeedback = async ({ documentId, rating, question, comment = "" }) => {
  const response = await api.post("/tutor/feedback", {
    documentId,
    rating,
    question,
    comment,
  });
  return response.data;
};
