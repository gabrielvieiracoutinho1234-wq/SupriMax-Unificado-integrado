
import flet as ft

AZUL = "#0B3D5C"
VERDE = "#8DC63F"
BRANCO = "#FFFFFF"
CINZA = "#555555"


def criar_tela_login(page, ao_entrar):

    usuario = ft.TextField(
        label="Usuário ou e-mail",
        prefix_icon=ft.Icons.PERSON,
        border_radius=10,
        color=AZUL,
        label_style=ft.TextStyle(color=AZUL),
        hint_style=ft.TextStyle(color=CINZA),
        border_color="#999999",
        focused_border_color=AZUL,
        cursor_color=AZUL,
    )

    senha = ft.TextField(
        label="Senha",
        password=True,
        can_reveal_password=True,
        prefix_icon=ft.Icons.LOCK,
        border_radius=10,
        color=AZUL,
        label_style=ft.TextStyle(color=AZUL),
        hint_style=ft.TextStyle(color=CINZA),
        border_color="#999999",
        focused_border_color=AZUL,
        cursor_color=AZUL,
    )

    mensagem = ft.Text(color="#B42318")

    def entrar(e):
        nome_usuario = (usuario.value or "").strip()

        if not nome_usuario:
            mensagem.value = "Informe seu usuário ou e-mail."
            page.update()
            return

        if not senha.value:
            mensagem.value = "Informe sua senha."
            page.update()
            return

        ao_entrar(nome_usuario)

    return ft.Column(
        controls=[
            ft.Container(height=25),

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

            ft.Container(height=30),

            ft.Text(
                "Bem-vindo!",
                size=26,
                weight=ft.FontWeight.BOLD,
                color=AZUL,
            ),

            ft.Text(
                "Entre para acessar sua conta de vendedor.",
                color=CINZA,
                size=14,
            ),

            usuario,
            senha,

            ft.Button(
                "Entrar",
                on_click=entrar,
                width=350,
                style=ft.ButtonStyle(
                    bgcolor=AZUL,
                    color=BRANCO,
                    padding=14,
                ),
            ),

            mensagem,

            ft.Text(
                "Ambiente demonstrativo",
                size=12,
                color=CINZA,
            ),
        ],
        spacing=10,
    )
