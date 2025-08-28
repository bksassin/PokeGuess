'use server';

/**
 * @fileOverview A flow to generate three random, incorrect Pokemon names.
 *
 * - generateIncorrectNames - A function that generates three incorrect Pokemon names.
 * - GenerateIncorrectNamesInput - The input type for the generateIncorrectNames function.
 * - GenerateIncorrectNamesOutput - The return type for the generateIncorrectNames function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateIncorrectNamesInputSchema = z.object({
  correctName: z.string().describe('The correct Pokemon name to exclude from the generated incorrect names.'),
});
export type GenerateIncorrectNamesInput = z.infer<typeof GenerateIncorrectNamesInputSchema>;

const GenerateIncorrectNamesOutputSchema = z.array(z.string()).length(3).describe('An array of three distinct, incorrect Pokemon names.');
export type GenerateIncorrectNamesOutput = z.infer<typeof GenerateIncorrectNamesOutputSchema>;

export async function generateIncorrectNames(input: GenerateIncorrectNamesInput): Promise<GenerateIncorrectNamesOutput> {
  return generateIncorrectNamesFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateIncorrectNamesPrompt',
  input: {schema: GenerateIncorrectNamesInputSchema},
  output: {schema: GenerateIncorrectNamesOutputSchema},
  prompt: `Generate three different Pokemon names that are not the same as {{correctName}}.

Output should be an array of three strings.  Do not include any duplicates.  Do not include the correct name.  Be creative and vary the names.`, 
});

const generateIncorrectNamesFlow = ai.defineFlow(
  {
    name: 'generateIncorrectNamesFlow',
    inputSchema: GenerateIncorrectNamesInputSchema,
    outputSchema: GenerateIncorrectNamesOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
