import flet as ft

AZUL = "#0B3D5C"
VERDE = "#8DC63F"
BRANCO = "#FFFFFF"
CINZA = "#555555"


def criar_tela_nova_solicitacao(page, ao_salvar, ao_cancelar):

    itens = []

    cliente = ft.TextField(
        label="Nome ou identificação do cliente",
        prefix_icon=ft.Icons.PERSON,
        border_radius=10,
        color=AZUL,
        label_style=ft.TextStyle(color=AZUL),
        hint_style=ft.TextStyle(color=CINZA),
        border_color="#999999",
        focused_border_color=AZUL,
        cursor_color=AZUL,
    )

    produto = ft.TextField(
        label="Nome do produto",
        prefix_icon=ft.Icons.INVENTORY_2,
        border_radius=10,
        color=AZUL,
        label_style=ft.TextStyle(color=AZUL),
        hint_style=ft.TextStyle(color=CINZA),
        border_color="#999999",
        focused_border_color=AZUL,
        cursor_color=AZUL,
    )

    quantidade = ft.TextField(
        label="Quantidade",
        prefix_icon=ft.Icons.NUMBERS,
        keyboard_type=ft.KeyboardType.NUMBER,
        border_radius=10,
        color=AZUL,
        label_style=ft.TextStyle(color=AZUL),
        hint_style=ft.TextStyle(color=CINZA),
        border_color="#999999",
        focused_border_color=AZUL,
        cursor_color=AZUL,
    )

    lista_itens = ft.Column(spacing=8)
    mensagem = ft.Text(color="#B42318")

    def atualizar_lista():
        lista_itens.controls.clear()

        for indice, item in enumerate(itens):
            lista_itens.controls.append(
                ft.Container(
                    content=ft.Row(
                        controls=[
                            ft.Column(
                                controls=[
                                    ft.Text(
                                        item["produto"],
                                        weight=ft.FontWeight.BOLD,
                                        color=AZUL,
                                    ),
                                    ft.Text(
                                        f"Quantidade: {item['quantidade']}",
                                        color=CINZA,
                                    ),
                                ],
                                spacing=3,
                                expand=True,
                            ),
                            ft.IconButton(
                                icon=ft.Icons.DELETE_OUTLINE,
                                icon_color="#B42318",
                                on_click=lambda e, i=indice: remover_item(i),
                            ),
                        ],
                    ),
                    padding=10,
                    bgcolor=BRANCO,
                    border_radius=10,
                )
            )

        page.update()

    def adicionar_item(e):
        nome = (produto.value or "").strip()
        valor = (quantidade.value or "").strip()

        if not nome:
            mensagem.value = "Informe o produto."
            page.update()
            return

        try:
            qtd = int(valor)
            if qtd <= 0:
                raise ValueError
        except ValueError:
            mensagem.value = "Informe uma quantidade válida."
            page.update()
            return

        itens.append({
            "produto": nome,
            "quantidade": qtd,
        })

        produto.value = ""
        quantidade.value = ""
        mensagem.value = ""

        atualizar_lista()

    def remover_item(indice):
        itens.pop(indice)
        atualizar_lista()

    def salvar_solicitacao(e):
        nome_cliente = (cliente.value or "").strip()

        if not nome_cliente:
            mensagem.value = "Informe o cliente."
            page.update()
            return

        if not itens:
            mensagem.value = "Adicione pelo menos um produto."
            page.update()
            return

        dados = {
            "cliente": nome_cliente,
            "itens": [item.copy() for item in itens],
        }

        ao_salvar(dados)

    return ft.Column(
        controls=[
            ft.Text(
                "SupriMax",
                size=30,
                weight=ft.FontWeight.BOLD,
                color=AZUL,
            ),

            ft.Text(
                "NOVA SOLICITAÇÃO",
                size=13,
                weight=ft.FontWeight.BOLD,
                color=VERDE,
            ),

            ft.Container(height=10),

            ft.Text(
                "Dados do cliente",
                size=20,
                weight=ft.FontWeight.BOLD,
                color=AZUL,
            ),

            cliente,

            ft.Divider(color="#CCCCCC"),

            ft.Text(
                "Adicionar produtos",
                size=20,
                weight=ft.FontWeight.BOLD,
                color=AZUL,
            ),

            produto,
            quantidade,

            ft.Button(
                "+ Adicionar produto",
                on_click=adicionar_item,
                width=350,
                style=ft.ButtonStyle(
                    bgcolor=AZUL,
                    color=BRANCO,
                    padding=12,
                ),
            ),

            ft.Divider(color="#CCCCCC"),

            ft.Text(
                "Produtos adicionados",
                size=18,
                weight=ft.FontWeight.BOLD,
                color=AZUL,
            ),

            lista_itens,

            mensagem,

            ft.Container(height=10),

            ft.Button(
                "Enviar solicitação",
                on_click=salvar_solicitacao,
                width=350,
                style=ft.ButtonStyle(
                    bgcolor=VERDE,
                    color=BRANCO,
                    padding=14,
                ),
            ),

            ft.OutlinedButton(
                "Cancelar",
                on_click=ao_cancelar,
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