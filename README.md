# 📱 Otimiza A23

Painel local para **otimizar celulares Samsung Galaxy** (feito para o A23, mas funciona em outros Galaxy com One UI) **sem root e sem formatar**, usando o ADB oficial do Google.

Tudo roda no seu PC, você vê cada comando executado em tempo real e **tudo pode ser desfeito**.

## O que ele faz

| Categoria | Otimização | Reversível |
|---|---|---|
| Diagnóstico | RAM, armazenamento, swap/RAM Plus, tempo ligado, processos que mais usam memória | — |
| Desempenho | Animações em 0.5x | ✅ |
| Desempenho | Recompilar todos os apps (ART `speed-profile`) | não precisa |
| Desempenho | Desligar RAM Plus (experimental) | ✅ |
| Bloatware | Remove apps pré-instalados de uma **lista curada** (Facebook, AR Zone, Bixby, Game Launcher, Samsung Free…) | ✅ |
| Segundo plano | Restringe apps pesados escolhidos por você | ✅ |
| Serviços | Desliga busca contínua de Wi-Fi/Bluetooth e de dispositivos próximos | ✅ |
| Manutenção | Limpa o cache de todos os apps, encerra processos parados, reinicia | — |

## Segurança

- **Backup automático** (lista de apps + configurações) antes de cada execução, em `dados/`.
- Os apps são removidos **apenas para o usuário** (`pm uninstall --user 0`). Nada é apagado do sistema, e um reset de fábrica restaura tudo.
- **Lista de bloqueio fixa**: pacotes críticos (sistema, telefone, teclado, Google Play, Knox…) são recusados mesmo se pedidos.
- Só remove o que está na lista curada em [`lib/catalogo.js`](lib/catalogo.js).
- **Histórico** com botão Desfazer por item ou "Desfazer tudo".
- Log permanente em `dados/log.txt`.

## Requisitos

- Windows 10/11
- [Node.js](https://nodejs.org) 18 ou superior
- Cabo USB que transfira dados

O ADB é baixado automaticamente na primeira execução (~7 MB, direto do Google).

## Como usar

1. **Baixe o projeto:** `git clone` ou *Code → Download ZIP* e extraia.
2. **Abra o painel:** dê dois cliques em `iniciar.bat`. O navegador abre em `http://localhost:4823`. Deixe a janela preta aberta.
3. **Instale o ADB:** se o painel pedir, clique em *Baixar e instalar ADB*.
4. **Ative a Depuração USB no celular:**
   - Configurações → Sobre o telefone → Informações de software → toque **7 vezes** em *Número de compilação*
   - Configurações → **Opções do desenvolvedor** → ative **Depuração USB**
   - Conecte o cabo no PC e, no celular, toque em **Sempre permitir neste computador → Permitir**
5. **Veja o diagnóstico** do aparelho.
6. **Escolha as otimizações:** *Marcar recomendados* seleciona só os itens seguros (verdes). Os opcionais (amarelos) você marca à mão.
7. Clique em **Aplicar selecionados** e acompanhe o log ao vivo à direita.
   - A recompilação roda por último e leva de 10 a 40 min. **Não desconecte o cabo.**
8. Clique em **Reiniciar celular**. O diagnóstico passa a mostrar o "antes" para comparar.

Depois de terminar, você pode desligar a Depuração USB nas Opções do desenvolvedor.

## Desfazer

Na seção **Histórico**, clique em *Desfazer* em qualquer item ou em *Desfazer tudo*. Os apps removidos voltam com `cmd package install-existing` e os ajustes voltam ao valor anterior.

## Observações

- **RAM Plus:** a chave usada via ADB pode não existir em todas as versões da One UI. Se o painel avisar, desligue manualmente em *Manutenção do dispositivo → Memória → RAM Plus*.
- **Segundo plano:** não restrinja apps de mensagens ou de banco, porque as notificações podem atrasar.
- **Recompilação:** vale repetir mensalmente, já que as atualizações de apps desfazem parte da otimização.

## Estrutura

```
iniciar.bat         atalho para iniciar
server.js           servidor local + execução dos comandos ADB
lib/catalogo.js     lista curada de bloatware, bloqueios e ajustes
public/index.html   painel
dados/              backups, histórico e log (gerado, fora do git)
ferramentas/        ADB baixado (gerado, fora do git)
```

## Aviso

Use por sua conta e risco. As operações são reversíveis e conservadoras, mas cada aparelho e cada versão de firmware pode se comportar de forma diferente.
