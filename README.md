# Acha Cliente

Prospecção de clientes locais com busca por raio e nicho no mapa, funil de vendas, campanhas de e-mail automáticas e fila de WhatsApp. Node.js, Express, React, PostgreSQL e Supabase.

## Funcionalidades

- **Busca por raio**: endereço ou clique no mapa, raio de 0,5 a 50 km, mais de 30 segmentos prontos ou termo livre, com dados do Google Places ou do OpenStreetMap.
- **Prioridade e motivo de abordagem**: calculados conforme o que o usuário vende (sites, marketing, automação, sistemas ou outro serviço).
- **Busca de e-mail** no site de cada empresa, com verificação do domínio antes do envio.
- **Funil de vendas** em quadro ou lista, com histórico, anotações e valor fechado.
- **Campanhas de e-mail**: modelos com variáveis, envio em fila com intervalo, limite diário, horário comercial, follow-up automático, descadastro e reenvio de falhas.
- **Fila do WhatsApp**: mensagem pronta e uma empresa por vez, sem envio em massa.
- **Escrever com IA**: rascunho de modelos de mensagem a partir da descrição da oferta.
- **Buscas salvas e agendadas**, destacando apenas as empresas novas.
- **Planos por cota** (Grátis, Essencial, Profissional e Equipe), com pagamento online ou liberação pelo administrador.
- **Equipe** com painel de desempenho, conformidade com a **LGPD** (exportar e excluir dados) e página pública para remover um negócio da base.
- **E-mail próprio por conta**: cada usuário envia pelo seu SMTP (Gmail, Outlook, Resend, Hostinger ou outro), com senha criptografada.

## Tecnologias

- **Backend**: Node.js, Express, Sequelize, JWT, Nodemailer, Stripe e Claude API (Anthropic)
- **Frontend**: React, Vite, React Router, Leaflet e Lucide
- **Banco e infraestrutura**: PostgreSQL (Supabase), pg_cron e Vercel
- **Dados de empresas**: Google Places API e OpenStreetMap (Overpass)
