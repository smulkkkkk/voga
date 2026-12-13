# VOGA — idiomas como se fala

App de idiomas focado em **conversa real**: um mascote com IA conversa com você no idioma escolhido, corrige cada frase (explicando em português), ensina gírias e a "fala real" dos nativos, e você treina memorização, listening e pronúncia.

**Idiomas:** inglês, espanhol, francês, italiano e alemão.

## O que tem

| Área | O que faz |
| --- | --- |
| **Conversa** | Chat com o mascote (Claude). Resposta no idioma + tradução + correções da sua frase + dica de fala real + palavras para memorizar. Modos: conversa livre, gírias, situações (café, aeroporto, entrevista, médico, date…) e sotaques. Voz: o mascote fala; você fala pelo microfone no Chrome/Edge. |
| **Mascotes** | 14 personagens com personalidade e voz própria: Zuri (mulher negra), Kofi (homem negro), Nia (menina negra), Theo (menino), Amira (mulher muçulmana), Ren (pessoa não-binária), Dona Cida (idosa), Rafa (cadeirante), Mei (asiática), Iara (indígena), Leo (surdo oralizado), Bolota (capivara), Lumi (raposa) e Juju (coruja). Todos liberados em todos os planos. |
| **Memorizar** | Repetição espaçada (SM-2). 10 frases novas por dia por idioma + seus cartões. Atalhos: espaço, 1–4. |
| **Gírias & fala real** | Gírias por país/região com exemplo em áudio e aviso de "use com cuidado"; comparação gramática × como as pessoas falam (gonna, chuis, pa', haste…). |
| **Listening** | Ditado com frases reais e nota por palavra; câmera lenta nos planos pagos. |
| **Pronúncia** | Ouça o nativo, repita e receba nota por palavra (Chrome/Edge). No Firefox: grave e compare com o nativo. |
| **Vídeos** | Recomendações por tipo e nível + vídeos que o admin adiciona (player só carrega ao clicar). |
| **Planos** | Essencial (grátis), Atelier e Couture — limites aplicados no servidor. |
| **Admin** | Métricas, usuários (plano, suspender, desbloquear, deslogar, promover), auditoria de segurança e curadoria de vídeos. |
| **Conta** | Perfil, idiomas, troca de senha, 2FA, sessões ativas, baixar meus dados e excluir conta (LGPD). |

## Rodar

Precisa do **Node.js 22.13+** (usa o SQLite que já vem no Node — sem banco para instalar).

```powershell
npm install
copy .env.example .env
npm start
```

Abra http://localhost:5173.

### IA do mascote

Sem credencial o mascote funciona em **modo offline** (perguntas prontas, sem correções). Para a conversa de verdade, coloque sua chave da Anthropic no `.env`:

```
ANTHROPIC_API_KEY=sua-chave
```

(ou rode `ant auth login` na máquina). Modelo usado: `claude-opus-5-5`, com resposta em JSON validado por esquema.

### Criar o administrador

Não existe admin nem senha padrão. Crie o seu (a senha é pedida sem aparecer na tela):

```powershell
npm run create-admin -- voce@email.com "Seu Nome"
```

Depois entre no app e ative o **2FA** em Conta › Segurança. Em produção (`NODE_ENV=production`) o painel admin exige 2FA.

### Testes

```powershell
npm test
```

18 testes de segurança e regras: cabeçalhos, cookies, CSRF, mass assignment, SQL injection, bloqueio de conta, acesso admin, travessia de diretório, limite de corpo, IDOR, limites de plano, 2FA (incluindo anti-replay), troca de senha, logout e exclusão de conta.

## Segurança

- **Senhas** com scrypt (N=2¹⁵, sal único) e comparação em tempo constante; política de senha forte; hash falso quando o e-mail não existe (evita descobrir e-mails pelo tempo de resposta).
- **Bloqueio de conta** após 5 senhas erradas (15 min, crescendo até 60) + limite de tentativas por IP.
- **2FA (TOTP)** compatível com Google Authenticator/Authy/1Password; segredo criptografado em repouso com AES-256-GCM; código não pode ser reutilizado.
- **Sessões** com token aleatório de 256 bits guardado só como hash; cookie `HttpOnly`, `SameSite=Strict` (e `Secure` + prefixo `__Host-` em produção); expira após 2 h parado ou 7 dias; trocar senha derruba todas as sessões; dá para ver e encerrar sessões.
- **CSRF** em duas camadas: checagem de `Origin` + cabeçalho customizado (força preflight) e token sincronizado por sessão.
- **Entrada**: esquemas estritos (campos extras recusados), limite de 32 KB por requisição, consultas SQL sempre parametrizadas.
- **XSS**: o front nunca usa `innerHTML` com dados; CSP rígida sem scripts ou estilos inline; links só `http(s)`.
- **Cabeçalhos**: CSP, HSTS (produção), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, COOP/CORP.
- **Autorização no servidor**: papéis, limites de plano, dono de cada recurso (sem IDOR); admin não pode se rebaixar; mudar papel exige confirmar a senha.
- **Auditoria** de logins, falhas, 2FA, trocas de senha/plano e ações de admin (retenção de 1 ano).
- **Privacidade/LGPD**: exportar e excluir dados; player do YouTube (versão sem cookies) só carrega ao clicar.
- **Cadeia de dependências mínima**: o servidor não usa framework; a única dependência é o SDK oficial da Anthropic (opcional).
- **Prompt injection**: o mascote recusa trocar de papel e a resposta da IA é validada por esquema e exibida só como texto.

### Antes de colocar no ar

1. `NODE_ENV=production`, `PUBLIC_ORIGIN=https://seu-dominio`, e HTTPS na frente (o app já manda HSTS e cookies `Secure`). Se usar proxy, `TRUST_PROXY=1`.
2. `PAYMENTS_MODE=off` e integre um provedor de pagamento (Stripe ou Mercado Pago) com **webhook assinado** — o modo `demo` troca de plano sem cobrar.
3. Faça backup da pasta `data/` (banco + chave `data/.secret`; sem a chave, os 2FA cadastrados param de funcionar). Ou defina `VOGA_SECRET` no ambiente.
4. Limites de taxa ficam em memória: com várias instâncias, use um proxy com rate limit (Cloudflare/Nginx).

## Navegadores

- **Firefox**: tudo funciona, exceto reconhecimento de fala (o Firefox não tem). Conversa por texto e pronúncia por gravação + comparação.
- **Chrome / Edge**: tudo, incluindo falar com o mascote e nota automática de pronúncia.
- As vozes do mascote vêm do sistema. No Windows, instale vozes extras em Configurações › Hora e idioma › Fala.

## Estrutura

```
server.js            servidor HTTP, rotas, sessões, CSRF, admin
lib/security.js      scrypt, TOTP, AES-GCM, rate limit, validação
lib/db.js            esquema SQLite
lib/ai.js            mascote-tutor (Claude) + modo offline
lib/catalog.js       idiomas, planos, mascotes, modos
lib/content.js       gírias, fala real, frases, listening, vídeos
public/              front-end (HTML/CSS/JS puros, sem build)
scripts/create-admin.js
test/security.test.js
```
