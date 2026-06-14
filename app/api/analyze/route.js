import { NextResponse } from 'next/server';

export async function POST(request) {
  const { imageBase64, mimeType } = await request.json();

 const prompt = `Você vai receber uma imagem de uma nota fiscal de supermercado. Sua única tarefa é responder com 6 números, no formato exato abaixo, sem mais nada:

MERCEARIA=valor
MISTURA=valor
HORTIFRUTI=valor
HIGIENE=valor
LIMPEZA=valor
OUTROS=valor

Some os valores dos itens de cada categoria:
- MERCEARIA: não-perecíveis (arroz, feijão, macarrão, óleo, biscoito, café, leite longa vida, achocolatado, enlatados, temperos, molhos, massa)
- MISTURA: proteínas e frios (carnes, frango, peixe, ovos, queijo, presunto, salsicha, linguiça)
- HORTIFRUTI: frutas, verduras e legumes frescos
- HIGIENE: higiene pessoal (sabonete, shampoo, pasta de dente, papel higiênico, desodorante, absorvente)
- LIMPEZA: limpeza doméstica (detergente, desinfetante, sabão em pó, água sanitária, esponja, multiuso)
- OUTROS: bebidas alcoólicas, cigarros ou qualquer item que não se encaixe acima

Use ponto como separador decimal. Use 0.00 se a categoria não tiver itens. Não escreva mais nada além dessas 6 linhas.`;
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 1024,
        messages: [{
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mimeType, data: imageBase64 } },
            { type: 'text', text: prompt },
          ],
        }],
      }),
    });

    const data = await res.json();
    if (data.error) throw new Error(data.error.message);

    const text = (data.content || []).map(c => c.text || '').join('');
    const keys = { MERCEARIA:'MERCEARIA', MISTURA:'MISTURA', HORTIFRUTI:'HORTIFRUTI', HIGIENE:'HIGIENE', LIMPEZA:'LIMPEZA', nao_categorizado:'OUTROS' };
    const result = {};
    for (const k in keys) {
      const m = text.match(new RegExp(keys[k] + '\\s*=\\s*([0-9]+(?:\\.[0-9]+)?)'));
      result[k] = m ? parseFloat(m[1]) : 0;
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
