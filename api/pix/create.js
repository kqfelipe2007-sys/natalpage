export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido' });
  }

  const apiKey = process.env.ATENAS_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'ATENAS_API_KEY não configurada na hospedagem' });
  }

  try {
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount < 1) {
      return res.status(400).json({ error: 'Valor inválido' });
    }

    const response = await fetch('https://atenaspay.com.br/api/pix/create', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: Number(amount.toFixed(2)),
        description: 'Pedido COMERCIO RTK',
        external_id: req.body?.external_id || `pedido-${Date.now()}`,
        expiration: 1800,
        product: {
          id: 'arvore-natal-120cm',
          name: 'Árvore Natal Decorada'
        }
      })
    });

    const data = await response.json();
    return res.status(response.status).json(data);
  } catch (error) {
    return res.status(502).json({ error: 'Não foi possível criar o Pix' });
  }
}
