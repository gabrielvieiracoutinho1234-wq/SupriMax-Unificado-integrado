
import flet as ft
import os

AZUL = "#0B3D5C"
VERDE = "#8DC63F"
BRANCO = "#FFFFFF"
FUNDO = "#F7F7F7"
CINZA = "#555555"


def criar_tela_inicio(
    vendedor,
    solicitadas,
    respondidas,
    recusadas,
    ao_nova_solicitacao,
    ao_ver_solicitacoes,
    ao_ver_perfil,
    ao_sair,
):

    def resumo(titulo, quantidade, cor):
        return ft.Container(
            content=ft.Column(
                controls=[
                    ft.Text(
                        titulo,
                        size=11,
                        color=CINZA,
                    ),
                    ft.Text(
                        str(quantidade),
                        size=26,
                        weight=ft.FontWeight.BOLD,
                        color=cor,
                    ),
                ],
                spacing=5,
            ),
            bgcolor=BRANCO,
            padding=10,
            border_radius=12,
            expand=True,
        )

    return ft.Column(
        controls=[
            # Cabeçalho
            ft.Column(
                controls=[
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
                ],
                spacing=2,
            ),

            ft.Container(height=12),

            # Saudação
            ft.Text(
                f"Olá, {vendedor}! 👋",
                size=24,
                weight=ft.FontWeight.BOLD,
                color=AZUL,
            ),

            ft.Text(
                "Bem-vindo ao seu painel de vendas.",
                size=14,
                color=CINZA,
            ),

            ft.Container(height=8),

            # Nova solicitação
            ft.Button(
                "+ Nova Solicitação",
                on_click=ao_nova_solicitacao,
                width=350,
                style=ft.ButtonStyle(
                    bgcolor=AZUL,
                    color=BRANCO,
                    padding=14,
                ),
            ),

            ft.Container(
                content=ft.Column(controls=[
                    ft.Text("Gestão em um só lugar", size=18, weight=ft.FontWeight.BOLD, color=AZUL),
                    ft.Text("Acompanhe solicitações, vendas e indicadores no painel.", size=13, color=CINZA),
                    ft.TextButton("Abrir painel gerencial →", url=os.getenv("SUPRIMAX_PAINEL_URL", "http://127.0.0.1:5173/"),
                                  style=ft.ButtonStyle(color=AZUL)),
                ], spacing=8),
                bgcolor=BRANCO, padding=16, border_radius=12,
            ),

            ft.Container(height=12),

            # Resumo
            ft.Text(
                "Minhas solicitações",
                size=20,
                weight=ft.FontWeight.BOLD,
                color=AZUL,
            ),

            ft.Row(
                controls=[
                    resumo("Solicitadas", solicitadas, "#D99A00"),
                    resumo("Respondidas", respondidas, "#238636"),
                    resumo("Recusadas", recusadas, "#B42318"),
                ],
                spacing=7,
            ),

            ft.Container(height=12),

            ft.Text(
                "Seus pedidos de cotação aparecem nesta área.",
                color="#444444",
                size=14,
            ),

            ft.Divider(color="#CCCCCC"),

            # Navegação
            ft.Row(
                controls=[
                    ft.TextButton(
                        "Início",
                        on_click=lambda e: None,
                        style=ft.ButtonStyle(
                            color=AZUL,
                        ),
                    ),
                    ft.TextButton(
                        "Solicitações",
                        on_click=ao_ver_solicitacoes,
                        style=ft.ButtonStyle(
                            color=AZUL,
                        ),
                    ),
                    ft.TextButton(
                        "Perfil",
                        on_click=ao_ver_perfil,
                        style=ft.ButtonStyle(
                            color=AZUL,
                        ),
                    ),
                ],
                alignment=ft.MainAxisAlignment.SPACE_AROUND,
            ),

            ft.OutlinedButton(
                "Sair da conta",
                on_click=ao_sair,
                style=ft.ButtonStyle(
                    color=AZUL,
                    side=ft.BorderSide(
                        width=1,
                        color=AZUL,
                    ),
                ),
            ),
        ],
        spacing=10,
        scroll=ft.ScrollMode.AUTO,
        expand=True,
    )
