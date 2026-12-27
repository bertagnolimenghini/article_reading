/**
 * 视频文稿校对端口：只修正语音识别错误，不改写内容。
 *
 * 实现必须返回与输入数量、顺序一致的段落数组；
 * 调用方会再次做相似度校验，拒绝被大幅改写的段落。
 */
export interface TranscriptCorrector {
  correctTranscript(paragraphs: string[]): Promise<string[]>;
}
