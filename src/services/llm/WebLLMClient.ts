import type * as WebLLM from "@mlc-ai/web-llm";

type LoadProgressCallback = (progress: number, text: string) => void;

// 1B model ~700 MB — sobib JSON-põhiseks veeru analüüsiks
const MODEL_ID = "Llama-3.2-1B-Instruct-q4f32_1-MLC";

class WebLLMClient {
  private engine: WebLLM.MLCEngine | null = null;
  private loadingPromise: Promise<void> | null = null;

  async load(onProgress?: LoadProgressCallback): Promise<void> {
    if (this.engine) return;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      // Dynamic import — web-llm ei laadi ega registreeri SW-d enne kui kasutaja seda soovib
      const webllm = await import("@mlc-ai/web-llm");
      this.engine = await webllm.CreateMLCEngine(MODEL_ID, {
        initProgressCallback: (report) => {
          onProgress?.(report.progress, report.text);
        },
      });
    })();

    return this.loadingPromise;
  }

  async complete(prompt: string, systemPrompt?: string): Promise<string> {
    if (!this.engine) throw new Error("WebLLM engine ei ole laaditud");

    const messages: WebLLM.ChatCompletionMessageParam[] = [];
    if (systemPrompt) messages.push({ role: "system", content: systemPrompt });
    messages.push({ role: "user", content: prompt });

    const reply = await this.engine.chat.completions.create({
      messages,
      temperature: 0.1,
      max_tokens: 1024,
      response_format: { type: "json_object" },
    });

    return reply.choices[0].message.content ?? "";
  }

  isLoaded(): boolean {
    return this.engine !== null;
  }

  async unload(): Promise<void> {
    await this.engine?.unload();
    this.engine = null;
    this.loadingPromise = null;
  }
}

export const webLLMClient = new WebLLMClient();
