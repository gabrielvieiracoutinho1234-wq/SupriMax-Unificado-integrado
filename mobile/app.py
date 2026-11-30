
import flet as ft
import httpx

from mobile.screens.login import criar_tela_login
from mobile.screens.inicio import criar_tela_inicio
from mobile.screens.solicitacoes import criar_tela_solicitacoes
from mobile.screens.perfil import criar_tela_perfil
from mobile.screens.nova_solicitacao import criar_tela_nova_solicitacao

from mobile.services.api_service import ApiService


AZUL = "#0B3D5C"
VERDE = "#8DC63F"
BRANCO = "#FFFFFF"
CINZA = "#555555"
FUNDO = "#F7F7F7"


def main(page: ft.Page):
    page.title = "SupriMax - Força de Vendas"
    page.bgcolor = FUNDO
    page.window.width = 430
    page.window.height = 760

    api = ApiService()
    vendedor = ""

    def mostrar(conteudo):
        page.clean()
        page.add(conteudo)
        page.update()

    def mostrar_erro(mensagem, ao_voltar):
        mostrar(
            ft.Column(
                controls=[
                    ft.Text(
                        "SupriMax",
                        size=30,
                        weight=ft.FontWeight.BOLD,
                        color=AZUL,
                    ),
                    ft.Text(
                        "Não foi possível concluir a operação",
                        size=20,
                        weight=ft.FontWeight.BOLD,
                        color="#B42318",
                    ),
                    ft.Text(
                        mensagem,
                        size=14,
                        color=CINZA,
                    ),
                    ft.Button(
                        "Voltar",
                        on_click=lambda e: ao_voltar(),
                        style=ft.ButtonStyle(
                            bgcolor=AZUL,
                            color=BRANCO,
                        ),
                    ),
                ],
                spacing=20,
            )
        )

    def tratar_erro(erro, ao_voltar):
        if isinstance(erro, httpx.ConnectError):
            mensagem = (
                "Não foi possível conectar ao servidor. "
                "Verifique se a API unificada está funcionando."
            )
        elif isinstance(erro, httpx.TimeoutException):
            mensagem = (
                "A API demorou para responder. "
                "Confira o servidor antes de tentar novamente. "
                "Se estava enviando um pedido, verifique se ele "
                "já foi cadastrado para evitar duplicação."
            )
        elif isinstance(erro, httpx.HTTPStatusError):
            mensagem = (
                f"A API retornou o código HTTP "
                f"{erro.response.status_code}."
            )
        elif isinstance(erro, ValueError):
            mensagem = str(erro)
        elif isinstance(erro, httpx.RequestError):
            mensagem = "Ocorreu uma falha de comunicação com a API."
        else:
            mensagem = "Ocorreu um erro inesperado."

        mostrar_erro(mensagem, ao_voltar)

    def entrar(nome_usuario):
        nonlocal vendedor
        try:
            api.autenticar(nome_usuario)
        except Exception as erro:
            tratar_erro(erro, mostrar_login)
            return
        vendedor = nome_usuario
        mostrar_inicio()

    def sair():
        nonlocal vendedor
        vendedor = ""
        mostrar_login()

    def mostrar_login():
        mostrar(criar_tela_login(page, entrar))

    def buscar_solicitacoes():
        return api.listar_solicitacoes()

    def mostrar_inicio():
        try:
            solicitacoes = buscar_solicitacoes()
        except Exception as erro:
            tratar_erro(erro, mostrar_inicio)
            return

        solicitadas = sum(
            s["status"] == "SOLICITADO"
            for s in solicitacoes
        )
        respondidas = sum(
            s["status"] in ("APROVADO", "CONCLUIDO")
            for s in solicitacoes
        )
        recusadas = sum(
            s["status"] == "RECUSADO"
            for s in solicitacoes
        )

        mostrar(
            criar_tela_inicio(
                vendedor,
                solicitadas,
                respondidas,
                recusadas,
                mostrar_nova_solicitacao,
                mostrar_solicitacoes,
                mostrar_perfil,
                sair,
            )
        )

    def salvar_solicitacao(dados):
        try:
            api.criar_solicitacao(dados, vendedor)
        except Exception as erro:
            tratar_erro(erro, mostrar_inicio)
            return

        mostrar_solicitacoes()

    def mostrar_nova_solicitacao():
        mostrar(
            criar_tela_nova_solicitacao(
                page,
                salvar_solicitacao,
                mostrar_inicio,
            )
        )

    def mostrar_solicitacoes():
        try:
            solicitacoes = buscar_solicitacoes()
        except Exception as erro:
            tratar_erro(erro, mostrar_inicio)
            return

        mostrar(
            criar_tela_solicitacoes(
                list(reversed(solicitacoes)),
                mostrar_nova_solicitacao,
                mostrar_detalhe,
                mostrar_inicio,
            )
        )

    def mostrar_detalhe(identificador):
        try:
            solicitacao = api.obter_solicitacao(identificador)
        except Exception as erro:
            tratar_erro(erro, mostrar_solicitacoes)
            return

        status = solicitacao["status"]

        if status in ("APROVADO", "CONCLUIDO"):
            cor_status = "#238636"
        elif status == "RECUSADO":
            cor_status = "#B42318"
        else:
            cor_status = "#D99A00"

        itens = []

        for item in solicitacao["itens"]:
            itens.append(
                ft.Container(
                    content=ft.Column(
                        controls=[
                            ft.Text(
                                item["produto"],
                                size=16,
                                weight=ft.FontWeight.BOLD,
                                color=AZUL,
                            ),
                            ft.Text(
                                f'Quantidade: {item["quantidade"]}',
                                size=14,
                                color=CINZA,
                            ),
                        ],
                        spacing=5,
                    ),
                    bgcolor=BRANCO,
                    padding=15,
                    border_radius=10,
                )
            )

        mostrar(
            ft.Column(
                controls=[
                    ft.Text(
                        "SupriMax",
                        size=30,
                        weight=ft.FontWeight.BOLD,
                        color=AZUL,
                    ),
                    ft.Text(
                        "DETALHES DA SOLICITAÇÃO",
                        size=13,
                        weight=ft.FontWeight.BOLD,
                        color=VERDE,
                    ),
                    ft.Container(height=15),
                    ft.Text(
                        f'Solicitação #{solicitacao["id"]}',
                        size=24,
                        weight=ft.FontWeight.BOLD,
                        color=AZUL,
                    ),
                    ft.Text(
                        f'Cliente: {solicitacao["cliente"]}',
                        size=16,
                        color=CINZA,
                    ),
                    ft.Text(
                        f'Status: {status}',
                        size=15,
                        weight=ft.FontWeight.BOLD,
                        color=cor_status,
                    ),
                    ft.Divider(color="#CCCCCC"),
                    ft.Text(
                        "Produtos solicitados",
                        size=20,
                        weight=ft.FontWeight.BOLD,
                        color=AZUL,
                    ),
                    *itens,
                    ft.Container(height=15),
                    ft.Button(
                        "Voltar às solicitações",
                        on_click=lambda e: mostrar_solicitacoes(),
                        width=350,
                        style=ft.ButtonStyle(
                            bgcolor=AZUL,
                            color=BRANCO,
                            padding=14,
                        ),
                    ),
                ],
                spacing=12,
                scroll=ft.ScrollMode.AUTO,
                expand=True,
            )
        )

    def mostrar_perfil():
        mostrar(
            criar_tela_perfil(
                vendedor,
                mostrar_inicio,
                sair,
            )
        )

    mostrar_login()


if __name__ == "__main__":
    ft.run(main)
