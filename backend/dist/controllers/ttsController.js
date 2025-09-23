"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ttsController = exports.TTSController = void 0;
const textToSpeech_1 = require("../services/textToSpeech");
class TTSController {
    async convertTextToSpeech(req, res) {
        try {
            const request = {
                text: req.body.text,
                model: req.body.model || 'aura-asteria-en',
                encoding: req.body.encoding || 'mp3',
                sample_rate: req.body.sample_rate || 24000,
                speed: req.body.speed || 1.0,
                streaming: req.body.streaming || false
            };
            const result = await (0, textToSpeech_1.getTextToSpeechService)().convertTextToSpeech(request);
            console.log('TTS Controller - Sending response:', {
                success: true,
                hasAudioData: !!result.audioData,
                audioDataLength: result.audioData ? result.audioData.length : 0,
                duration: result.duration,
                segmentsCount: result.segments ? result.segments.length : 0
            });
            res.json({
                success: true,
                data: result
            });
        }
        catch (error) {
            console.error('TTS controller error:', error);
            let statusCode = 500;
            let errorType = 'TTS conversion failed';
            if (error instanceof Error) {
                if (error.message.includes('Invalid voice model')) {
                    statusCode = 400;
                    errorType = 'Invalid voice model';
                }
                else if (error.message.includes('rate limit')) {
                    statusCode = 429;
                    errorType = 'Rate limit exceeded';
                }
                else if (error.message.includes('API key')) {
                    statusCode = 401;
                    errorType = 'Authentication failed';
                }
                else if (error.message.includes('payment required')) {
                    statusCode = 402;
                    errorType = 'Payment required';
                }
            }
            res.status(statusCode).json({
                success: false,
                error: errorType,
                message: error instanceof Error ? error.message : 'Unknown error',
                statusCode
            });
        }
    }
    async getAvailableVoices(req, res) {
        try {
            const voices = await (0, textToSpeech_1.getTextToSpeechService)().getAvailableVoices();
            res.json({
                success: true,
                data: {
                    voices: Object.values(voices),
                    count: Object.keys(voices).length
                }
            });
        }
        catch (error) {
            console.error('Get voices controller error:', error);
            res.status(500).json({
                success: false,
                error: 'Failed to get available voices',
                message: error instanceof Error ? error.message : 'Unknown error',
                statusCode: 500
            });
        }
    }
    async estimateDuration(req, res) {
        try {
            const { text, speed = 1.0 } = req.body;
            if (!text || typeof text !== 'string') {
                res.status(400).json({
                    success: false,
                    error: 'Invalid text',
                    message: 'Text parameter is required and must be a string',
                    statusCode: 400
                });
                return;
            }
            const duration = await (0, textToSpeech_1.getTextToSpeechService)().estimateDuration(text, speed);
            res.json({
                success: true,
                data: {
                    estimatedDuration: duration,
                    text: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
                    speed
                }
            });
        }
        catch (error) {
            console.error('Duration estimation controller error:', error);
            res.status(500).json({
                success: false,
                error: 'Duration estimation failed',
                message: error instanceof Error ? error.message : 'Unknown error',
                statusCode: 500
            });
        }
    }
}
exports.TTSController = TTSController;
exports.ttsController = new TTSController();
//# sourceMappingURL=ttsController.js.map