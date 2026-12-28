<?php

namespace App\Services\AI;

use App\Models\AIAgentConfig;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * RAG service: embeds documents into a vector index and retrieves relevant
 * chunks at query time. Backs the AI agent's knowledge-base grounding.
 */
class KnowledgeBaseService
{
    protected string $apiKey;
    protected string $embeddingModel = 'text-embedding-3-small';

    public function __construct()
    {
        $this->apiKey = config('services.openai.key') ?? env('OPENAI_API_KEY');
    }

    /**
     * Chunk + embed a knowledge base document and return embeddings.
     */
    public function embedDocument(string $text, string $sourceName): array
    {
        $chunks = $this->chunkText($text);

        $embeddings = $this->embedChunks($chunks);

        $result = [];
        foreach ($chunks as $i => $chunk) {
            $result[] = [
                'id' => hash('sha256', $sourceName . ':' . $i),
                'source' => $sourceName,
                'chunk_index' => $i,
                'text' => $chunk,
                'embedding' => $embeddings[$i],
            ];
        }

        return $result;
    }

    /**
     * Retrieve the most relevant chunks for a query using cosine similarity.
     */
    public function retrieve(string $query, array $documentChunks, int $topK = 3): array
    {
        $queryVector = $this->embedChunks([$query])[0];

        $scored = [];
        foreach ($documentChunks as $chunk) {
            $score = $this->cosineSimilarity($queryVector, $chunk['embedding']);
            $scored[] = ['chunk' => $chunk, 'score' => $score];
        }

        usort($scored, fn ($a, $b) => $b['score'] <=> $a['score']);

        return array_slice($scored, 0, $topK);
    }

    protected function chunkText(string $text, int $chunkSize = 500, int $overlap = 50): array
    {
        $sentences = preg_split('/(?<=[.!?])\s+/', trim($text)) ?: [];
        $chunks = [];
        $current = '';

        foreach ($sentences as $sentence) {
            if (mb_strlen($current . ' ' . $sentence) > $chunkSize && $current !== '') {
                $chunks[] = trim($current);
                // Keep overlap for context continuity.
                $current = mb_substr($current, -$overlap);
            }
            $current .= ' ' . $sentence;
        }

        if (trim($current) !== '') {
            $chunks[] = trim($current);
        }

        return $chunks ?: [$text];
    }

    protected function embedChunks(array $chunks): array
    {
        try {
            $response = Http::withToken($this->apiKey)
                ->post('https://api.openai.com/v1/embeddings', [
                    'model' => $this->embeddingModel,
                    'input' => $chunks,
                ]);

            if ($response->failed()) {
                throw new \RuntimeException('Embedding API error: ' . $response->body());
            }

            $data = $response->json('data', []);
            return array_map(fn ($item) => $item['embedding'], $data);
        } catch (\Throwable $e) {
            Log::error('Embedding failed', ['error' => $e->getMessage()]);
            return [];
        }
    }

    protected function cosineSimilarity(array $a, array $b): float
    {
        $dot = $normA = $normB = 0.0;
        foreach ($a as $i => $val) {
            $dot += $val * $b[$i];
            $normA += $val * $val;
            $normB += $b[$i] * $b[$i];
        }
        if ($normA == 0 || $normB == 0) return 0;
        return $dot / (sqrt($normA) * sqrt($normB));
    }
}