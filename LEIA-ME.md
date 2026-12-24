# fio · o app do Android

As telas são as mesmas da branch `main`: o app abre elas de ponta a ponta, guarda no celular (funciona sem internet) e elas se atualizam sozinhas.
O que este app faz é o que o navegador não consegue: chamar com o celular bloqueado, o fio no topo da cortina, e responder pelo aviso.

- `app/src`: `Tela` (as telas), `Ponte` (o que a tela pede pro celular), `Plano` (o que toca e o que foi respondido), `Cena` (qual foto é a de agora), `Aviso` (o que aparece), `Desenho` (o fio), `Toca` (acorda na hora).
- A tela manda a lista do que toca (`app/avisos.js`, na `main`) e grava as respostas. O celular não decide nada da rotina.
- `app/monta.sh` monta só com as ferramentas do Android. `app/prova.py` prova nos Androids 16 e 17.
- Nenhum dado pessoal mora aqui.
