
class SolicitacaoService:
    def __init__(self):
        self.solicitacoes = []
        self.proximo_id = 1

    def criar(self, dados, vendedor):
        solicitacao = {
            "id": self.proximo_id,
            "cliente": dados["cliente"],
            "vendedor": vendedor,
            "itens": dados["itens"],
            "status": "SOLICITADO"
        }

        self.solicitacoes.append(solicitacao)
        self.proximo_id += 1

        return solicitacao

    def listar(self):
        return list(reversed(self.solicitacoes))

    def obter_por_id(self, identificador):
        for solicitacao in self.solicitacoes:
            if solicitacao["id"] == identificador:
                return solicitacao

        return None

    def contar_por_status(self):
        return {
            "SOLICITADO": sum(
                s["status"] == "SOLICITADO"
                for s in self.solicitacoes
            ),
            "RESPONDIDO": sum(
                s["status"] == "RESPONDIDO"
                for s in self.solicitacoes
            ),
            "RECUSADO": sum(
                s["status"] == "RECUSADO"
                for s in self.solicitacoes
            )
        }
