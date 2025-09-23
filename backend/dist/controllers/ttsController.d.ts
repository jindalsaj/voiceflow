import { Request, Response } from 'express';
export declare class TTSController {
    convertTextToSpeech(req: Request, res: Response): Promise<void>;
    getAvailableVoices(req: Request, res: Response): Promise<void>;
    estimateDuration(req: Request, res: Response): Promise<void>;
}
export declare const ttsController: TTSController;
//# sourceMappingURL=ttsController.d.ts.map