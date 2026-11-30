
import flet as ft

AZUL = "#0B3D5C"
VERDE = "#8DC63F"
BRANCO = "#FFFFFF"
CINZA = "#555555"


def criar_tela_solicitacoes(
    solicitacoes,
    ao_nova_solicitacao,
    ao_ver_detalhe,
    ao_voltar,
):

    controles: list = [
        ft.Text(
            "SupriMax",
            size=32,
            weight=ft.FontWeight.BOLD,
            color=AZUL,
        ),

        ft.Text(
            "FORÇA DE VENDAS",
            size=13,
            weight=ft.FontWeight.BOLD,
            color=VERDE,
        ),

        ft.Container(height=12),

        ft.Text(
            "Minhas solicitações",
            size=24,
            weight=ft.FontWeight.BOLD,
            color=AZUL,
        ),
    ]

    if not solicitacoes:
        controles.append(
            ft.Container(
                content=ft.Text(
                    "Nenhuma solicitação cadastrada.",
                    color=CINZA,
                    size=14,
                ),
                padding=20,
                bgcolor=BRANCO,
                border_radius=10,
            )
        )

    else:
        for solicitacao in solicitacoes:

            status = solicitacao.get("status", "SOLICITADO")

            if status in ("APROVADO", "CONCLUIDO"):
                cor_status = "#238636"

            elif status == "RECUSADO":
                cor_status = "#B42318"

            else:
                cor_status = "#D99A00"

            controles.append(
                ft.Container(
                    content=ft.Column(
                        controls=[
                            ft.Text(
                                f"Solicitação #{solicitacao['id']}",
                                size=16,
                                weight=ft.FontWeight.BOLD,
                                color=AZUL,
                            ),

                            ft.Text(
                                f"Cliente: {solicitacao['cliente']}",
                                size=14,
                                color=CINZA,
                            ),

                            ft.Text(
                                f"Status: {status}",
                                color=cor_status,
                                weight=ft.FontWeight.BOLD,
                                size=14,
                            ),

                            ft.Text(
                                f"Quantidade de unidades: {solicitacao['itens']}",
                                size=14,
                                color=CINZA,
                            ),

                            ft.TextButton(
                                "Ver detalhes",
                                on_click=lambda e, id=solicitacao["id"]:
                                    ao_ver_detalhe(id),
                                style=ft.ButtonStyle(
                                    color=AZUL,
                                ),
                            ),
                        ],
                        spacing=5,
                    ),
                    bgcolor=BRANCO,
                    padding=15,
                    border_radius=12,
                )
            )

    controles.extend([
        ft.Container(height=10),

        ft.Button(
            "+ Nova solicitação",
            on_click=ao_nova_solicitacao,
            width=350,
            style=ft.ButtonStyle(
                bgcolor=AZUL,
                color=BRANCO,
                padding=14,
            ),
        ),

        ft.OutlinedButton(
            "Voltar ao início",
            on_click=ao_voltar,
            style=ft.ButtonStyle(
                color=AZUL,
                side=ft.BorderSide(
                    width=1,
                    color=AZUL,
                ),
            ),
        ),
    ])

    return ft.Column(
        controls=controles,
        spacing=10,
        scroll=ft.ScrollMode.AUTO,
        expand=True,
    )
