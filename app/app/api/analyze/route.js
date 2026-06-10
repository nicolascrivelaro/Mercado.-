import { NextResponse } from 'next/server';

export async function POST(request) {
  const { imageBase64, mimeType } = await request.json();

  const prompt = `Analise esta nota fiscal de supermercado. Some os valores de cada item por categoria e retorne APENAS JSON válido (sem markdown, sem explicação):
{"MERCEARIA":0.00,"MISTURA":0.00,"HORTIFRUTI":0.00,"HIGIENE":0.00,"LIMPEZA":0.00,"nao_categorizado":0.00}

Categorias:
- MERCEARIA: não-perecíveis (arroz, feijão, macarrão, óleo, biscoito, café, leite longa vida
