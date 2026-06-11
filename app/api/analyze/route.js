import { NextResponse } from 'next/server';

export async function POST(request) {
  const { imageBase64, mimeType } = await request.json();

  const prompt = `Analise esta nota fiscal de supermercado. Some os valores de cada item por categoria e retorne APENAS JSON válido (sem markdown, sem explicação):
{"MERCEARIA":0.00,"MISTURA":0.00,"HORTIFRUTI":0.00,"HIGIENE":0.00,"LIMPEZA":0.00,"nao_categorizado":0.00}

Categorias:
- MERCEARIA: não-perecíveis (arroz, feijão, macarrão, óleo, biscoito, café, leite longa vida, achocolatado, enlatados, temperos, molhos, massa)
- MISTURA: proteínas e frios (carnes, frango, peixe, ovos, queijo, presunto, salsicha, linguiça)
- HORTIFRUTI: frutas, verduras e legumes frescos
- HIGIENE: higiene pessoal (sabonete, shampoo, pasta de dente, papel higiênico, desodorante, absorvente)
- LIMPEZA: limpeza doméstica (detergente, desinfetante, sabão em pó, água sanitária, esponja, multiuso)
- nao_categorizado: bebidas alcoólicas, cigarros ou outros que não se encaixem`;

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 300,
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
    const clean = text.replace(/```[\w]*/g, '').replace(/```/g, '').trim();

    let result;
    try { result = JSON.parse(clean); }
    catch {
      const m = clean.match(/\{[\s\S]*\}/);
      if (m) result = JSON.parse(m[0]);
      else throw new Error('Não foi possível interpretar o cupom');
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
