# Privacy model

## What this protects

The link between a person and the BNB Chain reads they make. Normally an RPC call carries the caller's IP
address to the provider, and the provider can build a profile: this address is watched by this person, at
these times. MixRead sends the same calls through the Nym mixnet, so the provider sees a mixnet exit
gateway instead of the person.

## Who sees what

| Party | Sees | Does not see |
| --- | --- | --- |
| Local network or ISP | An encrypted connection to a Nym entry gateway | Which chain, which address, which method |
| Entry gateway | The user's IP, and encrypted mixnet packets | The destination and the contents |
| Mix nodes | Fixed-size encrypted packets | Sender, receiver, contents |
| Exit gateway (IPR) | The destination host and port | The user's IP; the payload, which is TLS to the destination |
| RPC provider | The query and the exit gateway's IP | The user's IP and identity |
| Chain observers | Onchain data, unchanged | Nothing new: this app does not touch onchain privacy |

## What is not protected

- **The query itself.** TLS ends at the RPC provider, so the provider reads the address and method. This
  app hides who is asking, not what is asked. Anyone wanting to hide the subject of a query needs a
  different tool.
- **Correlation by the provider.** If the same exit gateway asks about the same address at the same time
  as another session, timing can still hint at a link. The mixnet raises the cost of that analysis; it
  does not make it impossible.
- **Onchain data.** Balances, transfers and contract state stay public. This app is not a mixer and makes
  no claim about hiding transactions. The Nym track explicitly puts onchain address privacy out of scope.
- **Compromised endpoints.** If the browser or the machine is compromised, the attacker reads the screen
  and the keystrokes regardless of routing.
- **Availability metadata.** The tunnel setup itself contacts the Nym API and one gateway on the clearnet.
  That reveals that this machine uses Nym, not what it reads.

## Deliberate design choices

- No backend. A server would learn every query and undo the point.
- No analytics, no fonts, no CDN. Every extra host is another party that sees a request.
- The direct path is closed twice. The leak guard catches a programming mistake and says so loudly; the
  Content Security Policy is the layer that holds even if the guard is bypassed. The app has a button that
  demonstrates both, so a reviewer does not have to take the claim on trust.
- Public RPC endpoints only, so nobody has to buy an API key to check the claim.
