# "Esqueci minha senha" — Design curto

Data: 2026-11-30 · 1ª de 4 melhorias (depois: página do ator, top 5 de séries, detalhes das revisões)

**Intenção:** quem esqueceu a senha consegue criar outra sem perder a conta. **Por enquanto, só para o autor** (decisão dele): usa o e-mail embutido do Supabase, que só entrega para e-mails da equipe do projeto e com limite de poucos por hora.

**Abordagem:** só uma sensata. Não dá para saber quem é o autor antes do login, então o link aparece para todos e a mensagem é honesta. Configurar um serviço de e-mail externo (SMTP) depois libera para todos, sem mudar código.

**Design:**
- `login.html`: link "Esqueci minha senha" → modo com só o e-mail e o botão "Enviar link".
  - `resetPasswordForEmail(email, { redirectTo: <site>/nova-senha.html })`.
  - Sucesso → "Se esse e-mail tiver conta, enviamos um link para criar uma senha nova. Confira também a caixa de spam. No momento, só o administrador do site recebe esse e-mail." (mesma mensagem para qualquer e-mail).
  - Limite de envio (429) → "Muitos pedidos seguidos. Espere alguns minutos e tente de novo."
- `nova-senha.html` + `js/nova-senha.js`: abre pelo link do e-mail.
  - Sem sessão de recuperação → "Este link expirou ou já foi usado. Peça um novo na tela de login."
  - Senão: Nova senha + Confirmar (mínimo de 8 caracteres e iguais, função pura `validarNovaSenha` testada).
  - `updateUser({ password })` → vai para `index.html`.
- Supabase (autor): Authentication → URL Configuration → Site URL = endereço do Pages; Redirect URLs com `…/nova-senha.html` do Pages e do Live Server. Tradução do e-mail: opcional.

**Não-objetivos:** SMTP próprio, trocar senha estando logado, trocar e-mail.
