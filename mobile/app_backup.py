
import flet as ft

from mobile.screens.login import criar_tela_login
from mobile.screens.inicio import criar_tela_inicio
from mobile.screens.solicitacoes import criar_tela_solicitacoes
from mobile.screens.perfil import criar_tela_perfil
from mobile.screens.nova_solicitacao import criar_tela_nova_solicitacao

from mobile.services.solicitacao_service import SolicitacaoService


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

    servico = SolicitacaoService()
    vendedor = ""

    def mostrar(conteudo):
        page.clean()
        page.add(conteudo)
        page.update()

    def entrar(nome_usuario):
        nonlocal vendedor
        vendedor = nome_usuario
        mostrar_inicio()

    def sair():
        nonlocal vendedor
        vendedor = ""
        mostrar_login()

    def mostrar_login():
        mostrar(criar_tela_login(page, entrar))

    def mostrar_inicio():
        contagens = servico.contar_por_status()

        mostrar(
            criar_tela_inicio(
                vendedor,
                contagens["SOLICITADO"],
                contagens["RESPONDIDO"],
                contagens["RECUSADO"],
                mostrar_nova_solicitacao,
                mostrar_solicitacoes,
                mostrar_perfil,
                sair,
            )
        )

    def salvar_solicitacao(dados):
        servico.criar(dados, vendedor)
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
        mostrar(
            criar_tela_solicitacoes(
                servico.listar(),
                mostrar_nova_solicitacao,
                mostrar_detalhe,
                mostrar_inicio,
            )
        )

    def mostrar_detalhe(identificador):
        solicitacao = servico.obter_por_id(identificador)

        if solicitacao is None:
            mostrar_solicitacoes()
            return

        status = solicitacao["status"]

        if status == "RESPONDIDO":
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
                    # Cabeçalho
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

                    # Identificação da solicitação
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

                    # Produtos
                    ft.Text(
                        "Produtos solicitados",
                        size=20,
                        weight=ft.FontWeight.BOLD,
                        color=AZUL,
                    ),

                    *itens,

                    ft.Container(height=15),

                    # Voltar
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
