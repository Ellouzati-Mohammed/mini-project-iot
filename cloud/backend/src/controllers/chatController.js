import { processChatQuestion } from '../services/chatService.js';

export const chat = async (req, res) => {
  try {
    const { question } = req.body;

    if (!question || typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Veuillez fournir une question.',
      });
    }

    const result = await processChatQuestion(question.trim());

    return res.status(200).json({
      success: true,
      question: question.trim(),
      answer: result.answer,
      sources: result.sources,
    });
  } catch (error) {
    console.error('Erreur chatbot :', error.message);

    return res.status(500).json({
      success: false,
      message: 'Erreur lors du traitement de la question.',
    });
  }
};