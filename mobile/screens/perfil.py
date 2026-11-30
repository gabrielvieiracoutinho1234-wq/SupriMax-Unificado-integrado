
import flet as ft

AZUL = "#0B3D5C"
VERDE = "#8DC63F"
BRANCO = "#FFFFFF"
CINZA = "#555555"


def criar_tela_perfil(vendedor, ao_voltar, ao_sair):

    return ft.Column(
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

            ft.Container(height=20),

            ft.Text(
                "Perfil do vendedor",
                size=24,
                weight=ft.FontWeight.BOLD,
                color=AZUL,
            ),

            # Cartão do vendedor
            ft.Container(
                content=ft.Column(
                    controls=[
                        ft.Icon(
                            ft.Icons.ACCOUNT_CIRCLE,
                            size=85,
                            color=AZUL,
                        ),

                        ft.Text(
                            vendedor,
                            size=20,
                            weight=ft.FontWeight.BOLD,
                            color=AZUL,
                        ),

                        ft.Text(
                            "Vendedor SupriMax",
                            size=14,
                            color=CINZA,
                        ),
                    ],
                    horizontal_alignment=ft.CrossAxisAlignment.CENTER,
                    spacing=8,
                ),
                bgcolor=BRANCO,
                padding=25,
                border_radius=12,
                alignment=ft.Alignment.CENTER,
                width=350,
            ),

            ft.Container(height=15),

            ft.Text(
                "Informações da conta",
                size=18,
                weight=ft.FontWeight.BOLD,
                color=AZUL,
            ),

            # Informações do usuário
            ft.ListTile(
                leading=ft.Icon(
                    ft.Icons.PERSON,
                    color=AZUL,
                ),
                title=ft.Text(
                    "Usuário",
                    color=AZUL,
                    weight=ft.FontWeight.BOLD,
                ),
                subtitle=ft.Text(
                    vendedor,
                    color=CINZA,
                    size=14,
                ),
            ),

            ft.Divider(color="#CCCCCC"),

            # Informações do sistema
            ft.ListTile(
                leading=ft.Icon(
                    ft.Icons.INFO_OUTLINE,
                    color=AZUL,
                ),
                title=ft.Text(
                    "Sistema",
                    color=AZUL,
                    weight=ft.FontWeight.BOLD,
                ),
                subtitle=ft.Text(
                    "SupriMax - Força de Vendas",
                    color=CINZA,
                    size=14,
                ),
            ),

            ft.Container(height=15),

            # Botão voltar
            ft.Button(
                "Voltar ao início",
                on_click=ao_voltar,
                width=350,
                style=ft.ButtonStyle(
                    bgcolor=AZUL,
                    color=BRANCO,
                    padding=14,
                ),
            ),

            # Botão sair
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
        spacing=8,
        scroll=ft.ScrollMode.AUTO,
        expand=True,
    )
