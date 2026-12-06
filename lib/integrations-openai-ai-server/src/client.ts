import OpenAI from "openai";
import { openaiClientOptions } from "./config";

export const openai = new OpenAI(openaiClientOptions());
