
"""Cliente Flet para a API Node do projeto unificado e banco compartilhado."""
import os
import httpx


class ApiService:
    def __init__(self):
        self.base_url = os.getenv("SUPRIMAX_API_URL", "http://127.0.0.1:3001/api")
        self.token = None

    def autenticar(self, vendedor):
        """Login demonstrativo; em produção, receberá o token OIDC corporativo."""
        with httpx.Client(timeout=10.0) as cliente:
            resposta = cliente.post(
                f"{self.base_url}/auth/dev-login",
                json={"usuario": vendedor, "perfil": "gerente_vendas"},
            )
            resposta.raise_for_status()
            self.token = resposta.json()["token"]

    def _headers(self):
        if not self.token:
            raise RuntimeError("Faça login antes de acessar as solicitações.")
        return {"Authorization": f"Bearer {self.token}"}

    @staticmethod
    def _localizar(itens, nome, tipo):
        procurado = nome.strip().casefold()
        encontrado = next((item for item in itens if item["nome"].casefold() == procurado), None)
        if not encontrado:
            raise ValueError(f"{tipo} '{nome}' não foi encontrado no cadastro compartilhado.")
        return encontrado["id"]

    def _dimensoes(self, cliente):
        resposta = cliente.get(f"{self.base_url}/dimensoes", headers=self._headers())
        resposta.raise_for_status()
        return resposta.json()["dados"]

    def criar_solicitacao(self, dados, vendedor):
        with httpx.Client(timeout=10.0) as cliente:
            dimensoes = self._dimensoes(cliente)
            payload = {
                "clienteId": self._localizar(dimensoes["clientes"], dados["cliente"], "Cliente"),
                "vendedor": vendedor,
                "itens": [
                    {"produtoId": self._localizar(dimensoes["produtos"], item["produto"], "Produto"), "quantidade": item["quantidade"]}
                    for item in dados["itens"]
                ],
            }
            resposta = cliente.post(f"{self.base_url}/solicitacoes", json=payload, headers=self._headers())
            resposta.raise_for_status()
            return resposta.json()["dados"]

    def listar_solicitacoes(self):
        with httpx.Client(timeout=10.0) as cliente:
            resposta = cliente.get(f"{self.base_url}/solicitacoes", headers=self._headers())
            resposta.raise_for_status()
            return resposta.json()["dados"]

    def obter_solicitacao(self, identificador):
        with httpx.Client(timeout=10.0) as cliente:
            resposta = cliente.get(f"{self.base_url}/solicitacoes/{identificador}", headers=self._headers())
            resposta.raise_for_status()
            return resposta.json()["dados"]
