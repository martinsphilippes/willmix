/*
 * Primazia do Supplier e autorização da Factory (dono, 04/12/2026;
 * docs/SUPPLIER_PRIMACY.md): o Supplier do book age do lado do fornecedor e
 * precisa de login; a Factory só age com a autorização da Wellmix.
 */
export const pt = {
  "bookingLots.error.book_supplier_required":
    "O book precisa do Supplier (o Fornecedor, dono do book) para fechar e para abrir a Pre-order. A Pre-order nunca vai para a Factory por falta dele.",
  "supplierRequests.error.book_supplier_required":
    "O book precisa do Supplier (o Fornecedor, dono do book) para fechar e para abrir a Pre-order. A Pre-order nunca vai para a Factory por falta dele.",
  "quote.error.book_supplier_required":
    "O book precisa do Supplier (o Fornecedor, dono do book) para fechar e para abrir a Pre-order. A Pre-order nunca vai para a Factory por falta dele.",
  "strategy.error.book_supplier_required":
    "O book precisa do Supplier (o Fornecedor, dono do book) para fechar e para abrir a Pre-order. A Pre-order nunca vai para a Factory por falta dele.",
  "supplierPrimacy.error.book_supplier_required":
    "O book precisa do Supplier (o Fornecedor, dono do book) para fechar e para abrir a Pre-order. A Pre-order nunca vai para a Factory por falta dele.",
  "bookingLots.error.book_factory_unauthorized":
    "O responsável pelo book é uma Factory sem autorização da Wellmix. Autorize a Factory neste book (ou no item) ou escolha o Supplier.",
  "supplierRequests.error.book_factory_unauthorized":
    "O responsável pelo book é uma Factory sem autorização da Wellmix. Autorize a Factory neste book (ou no item) ou escolha o Supplier.",
  "quote.error.book_factory_unauthorized":
    "O responsável pelo book é uma Factory sem autorização da Wellmix. Autorize a Factory neste book (ou no item) ou escolha o Supplier.",
  "strategy.error.book_factory_unauthorized":
    "O responsável pelo book é uma Factory sem autorização da Wellmix. Autorize a Factory neste book (ou no item) ou escolha o Supplier.",
  "supplierPrimacy.error.book_factory_unauthorized":
    "O responsável pelo book é uma Factory sem autorização da Wellmix. Autorize a Factory neste book (ou no item) ou escolha o Supplier.",
  "bookingLots.error.book_supplier_no_login":
    "O Supplier do book ainda não tem acesso ao portal. O administrador cria o login no cadastro dele (há uma pendência para isso); depois, tente de novo.",
  "supplierRequests.error.book_supplier_no_login":
    "O Supplier do book ainda não tem acesso ao portal. O administrador cria o login no cadastro dele (há uma pendência para isso); depois, tente de novo.",
  "quote.error.book_supplier_no_login":
    "O Supplier do book ainda não tem acesso ao portal. O administrador cria o login no cadastro dele (há uma pendência para isso); depois, tente de novo.",
  "strategy.error.book_supplier_no_login":
    "O Supplier do book ainda não tem acesso ao portal. O administrador cria o login no cadastro dele (há uma pendência para isso); depois, tente de novo.",
  "supplierPrimacy.error.book_supplier_no_login":
    "O Supplier do book ainda não tem acesso ao portal. O administrador cria o login no cadastro dele (há uma pendência para isso); depois, tente de novo.",
  "bookingLots.error.book_supplier_no_email":
    "O Supplier do book não tem login e o cadastro dele não tem e-mail para o portal criar o acesso sozinho. Preencha o e-mail no cadastro ou peça ao administrador o login.",
  "supplierRequests.error.book_supplier_no_email":
    "O Supplier do book não tem login e o cadastro dele não tem e-mail para o portal criar o acesso sozinho. Preencha o e-mail no cadastro ou peça ao administrador o login.",
  "quote.error.book_supplier_no_email":
    "O Supplier do book não tem login e o cadastro dele não tem e-mail para o portal criar o acesso sozinho. Preencha o e-mail no cadastro ou peça ao administrador o login.",
  "strategy.error.book_supplier_no_email":
    "O Supplier do book não tem login e o cadastro dele não tem e-mail para o portal criar o acesso sozinho. Preencha o e-mail no cadastro ou peça ao administrador o login.",
  "supplierPrimacy.error.book_supplier_no_email":
    "O Supplier do book não tem login e o cadastro dele não tem e-mail para o portal criar o acesso sozinho. Preencha o e-mail no cadastro ou peça ao administrador o login.",
  "bookingLots.error.factory_not_authorized":
    "A Factory só age com a autorização da Wellmix para este book ou produto. Quem responde é o Supplier.",
  "supplierRequests.error.factory_not_authorized":
    "A Factory só age com a autorização da Wellmix para este book ou produto. Quem responde é o Supplier.",
  "quote.error.factory_not_authorized":
    "A Factory só age com a autorização da Wellmix para este book ou produto. Quem responde é o Supplier.",
  "strategy.error.factory_not_authorized":
    "A Factory só age com a autorização da Wellmix para este book ou produto. Quem responde é o Supplier.",
  "supplierPrimacy.error.factory_not_authorized":
    "A Factory só age com a autorização da Wellmix para este book ou produto. Quem responde é o Supplier.",
  "bookingLots.error.factory_invalid": "Este cadastro não é uma Factory.",
  "supplierRequests.error.factory_invalid": "Este cadastro não é uma Factory.",
  "quote.error.factory_invalid": "Este cadastro não é uma Factory.",
  "strategy.error.factory_invalid": "Este cadastro não é uma Factory.",
  "supplierPrimacy.error.factory_invalid": "Este cadastro não é uma Factory.",
  "supplierPrimacy.task.title": "Criar o login do Supplier {name}",
  "supplierPrimacy.task.detail":
    "Books nº {books}: sem o login, o book não fecha e a Pre-order não sai.",
  "tasks.group.supplier_login": "Login do Supplier a criar",
  "strategy.issue.factory_unauthorized":
    "Factory sem autorização da Wellmix para este produto",
  "supplierPrimacy.settings.label": "Criar o login do Supplier sozinho",
  "supplierPrimacy.settings.hint":
    "Não (padrão): Supplier sem login trava o fechamento do book e a Pre-order, e o administrador cria o login. Sim: nessa hora, o portal cria o login pelo e-mail do cadastro e manda o e-mail para definir a senha.",
  "supplierPrimacy.alert.noLogin":
    "Supplier do book sem acesso ao portal: o book não fecha e a Pre-order não sai até o login existir.",
  "supplierPrimacy.alert.noSupplier":
    "Book sem Supplier: só fecha com ele. Quem age do lado do fornecedor é o Supplier; a Factory só com autorização.",
  "supplierPrimacy.alert.factoryPartner":
    "O responsável pelo book é uma Factory: ela só age com a autorização abaixo. Sem ela, o book não fecha.",
  "supplierPrimacy.factory.title": "Autorização da Factory",
  "supplierPrimacy.factory.hint":
    "Quem age do lado do fornecedor é o Supplier. A Factory, mesmo com login, só consulta, a menos que a Wellmix a autorize aqui (o administrador e o analista que travou o book).",
  "supplierPrimacy.factory.book": "{name} neste book",
  "supplierPrimacy.factory.item": "{name} neste item",
  "supplierPrimacy.factory.on": "Autorizada",
  "supplierPrimacy.factory.off": "Sem autorização (só consulta)",
  "supplierPrimacy.factory.authorize": "Autorizar",
  "supplierPrimacy.factory.revoke": "Tirar a autorização",
  "supplierPrimacy.factory.saved": "Autorização da Factory gravada.",
  "supplierPrimacy.factory.products": "Factories autorizadas para este produto",
  "supplierPrimacy.factory.productsHint":
    "Só a Factory autorizada recebe convite de cotação deste produto e responde. Quem age do lado do fornecedor é o Supplier.",
  "supplierPrimacy.factory.none": "Nenhuma Factory autorizada.",
  "supplierPrimacy.factory.pick": "Escolha a Factory",
  "supplierPrimacy.factory.readonly":
    "A Wellmix não autorizou a sua empresa (Factory) a agir aqui: você pode consultar. Quem responde é o Supplier.",
};

export const en = {
  "bookingLots.error.book_supplier_required":
    "The book needs the Supplier (the book owner) to close and to open a Pre-order. The Pre-order never goes to the Factory for lack of a Supplier.",
  "supplierRequests.error.book_supplier_required":
    "The book needs the Supplier (the book owner) to close and to open a Pre-order. The Pre-order never goes to the Factory for lack of a Supplier.",
  "quote.error.book_supplier_required":
    "The book needs the Supplier (the book owner) to close and to open a Pre-order. The Pre-order never goes to the Factory for lack of a Supplier.",
  "strategy.error.book_supplier_required":
    "The book needs the Supplier (the book owner) to close and to open a Pre-order. The Pre-order never goes to the Factory for lack of a Supplier.",
  "supplierPrimacy.error.book_supplier_required":
    "The book needs the Supplier (the book owner) to close and to open a Pre-order. The Pre-order never goes to the Factory for lack of a Supplier.",
  "bookingLots.error.book_factory_unauthorized":
    "The book owner is a Factory without Wellmix authorization. Authorize the Factory on this book (or the item) or choose the Supplier.",
  "supplierRequests.error.book_factory_unauthorized":
    "The book owner is a Factory without Wellmix authorization. Authorize the Factory on this book (or the item) or choose the Supplier.",
  "quote.error.book_factory_unauthorized":
    "The book owner is a Factory without Wellmix authorization. Authorize the Factory on this book (or the item) or choose the Supplier.",
  "strategy.error.book_factory_unauthorized":
    "The book owner is a Factory without Wellmix authorization. Authorize the Factory on this book (or the item) or choose the Supplier.",
  "supplierPrimacy.error.book_factory_unauthorized":
    "The book owner is a Factory without Wellmix authorization. Authorize the Factory on this book (or the item) or choose the Supplier.",
  "bookingLots.error.book_supplier_no_login":
    "The book's Supplier has no portal access yet. The administrator creates the login on its record (there is a task for it); then try again.",
  "supplierRequests.error.book_supplier_no_login":
    "The book's Supplier has no portal access yet. The administrator creates the login on its record (there is a task for it); then try again.",
  "quote.error.book_supplier_no_login":
    "The book's Supplier has no portal access yet. The administrator creates the login on its record (there is a task for it); then try again.",
  "strategy.error.book_supplier_no_login":
    "The book's Supplier has no portal access yet. The administrator creates the login on its record (there is a task for it); then try again.",
  "supplierPrimacy.error.book_supplier_no_login":
    "The book's Supplier has no portal access yet. The administrator creates the login on its record (there is a task for it); then try again.",
  "bookingLots.error.book_supplier_no_email":
    "The book's Supplier has no login and its record has no e-mail for the portal to create the access. Fill in the e-mail or ask the administrator for the login.",
  "supplierRequests.error.book_supplier_no_email":
    "The book's Supplier has no login and its record has no e-mail for the portal to create the access. Fill in the e-mail or ask the administrator for the login.",
  "quote.error.book_supplier_no_email":
    "The book's Supplier has no login and its record has no e-mail for the portal to create the access. Fill in the e-mail or ask the administrator for the login.",
  "strategy.error.book_supplier_no_email":
    "The book's Supplier has no login and its record has no e-mail for the portal to create the access. Fill in the e-mail or ask the administrator for the login.",
  "supplierPrimacy.error.book_supplier_no_email":
    "The book's Supplier has no login and its record has no e-mail for the portal to create the access. Fill in the e-mail or ask the administrator for the login.",
  "bookingLots.error.factory_not_authorized":
    "The Factory only acts with Wellmix authorization for this book or product. The Supplier is the one who answers.",
  "supplierRequests.error.factory_not_authorized":
    "The Factory only acts with Wellmix authorization for this book or product. The Supplier is the one who answers.",
  "quote.error.factory_not_authorized":
    "The Factory only acts with Wellmix authorization for this book or product. The Supplier is the one who answers.",
  "strategy.error.factory_not_authorized":
    "The Factory only acts with Wellmix authorization for this book or product. The Supplier is the one who answers.",
  "supplierPrimacy.error.factory_not_authorized":
    "The Factory only acts with Wellmix authorization for this book or product. The Supplier is the one who answers.",
  "bookingLots.error.factory_invalid": "This record is not a Factory.",
  "supplierRequests.error.factory_invalid": "This record is not a Factory.",
  "quote.error.factory_invalid": "This record is not a Factory.",
  "strategy.error.factory_invalid": "This record is not a Factory.",
  "supplierPrimacy.error.factory_invalid": "This record is not a Factory.",
  "supplierPrimacy.task.title": "Create the login for Supplier {name}",
  "supplierPrimacy.task.detail":
    "Books no. {books}: without the login, the book does not close and the Pre-order is not sent.",
  "tasks.group.supplier_login": "Supplier login to create",
  "strategy.issue.factory_unauthorized":
    "Factory without Wellmix authorization for this product",
  "supplierPrimacy.settings.label": "Create the Supplier login automatically",
  "supplierPrimacy.settings.hint":
    "No (default): a Supplier without login blocks closing the book and the Pre-order, and the administrator creates the login. Yes: at that moment the portal creates the login from the record's e-mail and sends the e-mail to set the password.",
  "supplierPrimacy.alert.noLogin":
    "The book's Supplier has no portal access: the book does not close and the Pre-order is not sent until the login exists.",
  "supplierPrimacy.alert.noSupplier":
    "Book without a Supplier: it only closes with one. The Supplier acts on the supplier side; the Factory only with authorization.",
  "supplierPrimacy.alert.factoryPartner":
    "The book owner is a Factory: it only acts with the authorization below. Without it, the book does not close.",
  "supplierPrimacy.factory.title": "Factory authorization",
  "supplierPrimacy.factory.hint":
    "The Supplier acts on the supplier side. The Factory, even with a login, only views, unless Wellmix authorizes it here (the administrator and the analyst holding the book).",
  "supplierPrimacy.factory.book": "{name} on this book",
  "supplierPrimacy.factory.item": "{name} on this item",
  "supplierPrimacy.factory.on": "Authorized",
  "supplierPrimacy.factory.off": "Not authorized (view only)",
  "supplierPrimacy.factory.authorize": "Authorize",
  "supplierPrimacy.factory.revoke": "Revoke the authorization",
  "supplierPrimacy.factory.saved": "Factory authorization saved.",
  "supplierPrimacy.factory.products": "Factories authorized for this product",
  "supplierPrimacy.factory.productsHint":
    "Only an authorized Factory gets quote invitations for this product and answers. The Supplier acts on the supplier side.",
  "supplierPrimacy.factory.none": "No Factory authorized.",
  "supplierPrimacy.factory.pick": "Choose the Factory",
  "supplierPrimacy.factory.readonly":
    "Wellmix has not authorized your company (Factory) to act here: you can view. The Supplier answers.",
};

export const zh = {
  "bookingLots.error.book_supplier_required":
    "Book 需要供应商（Book 负责人）才能关闭和发起 Pre-order。没有供应商时，Pre-order 不会转给工厂。",
  "supplierRequests.error.book_supplier_required":
    "Book 需要供应商（Book 负责人）才能关闭和发起 Pre-order。没有供应商时，Pre-order 不会转给工厂。",
  "quote.error.book_supplier_required":
    "Book 需要供应商（Book 负责人）才能关闭和发起 Pre-order。没有供应商时，Pre-order 不会转给工厂。",
  "strategy.error.book_supplier_required":
    "Book 需要供应商（Book 负责人）才能关闭和发起 Pre-order。没有供应商时，Pre-order 不会转给工厂。",
  "supplierPrimacy.error.book_supplier_required":
    "Book 需要供应商（Book 负责人）才能关闭和发起 Pre-order。没有供应商时，Pre-order 不会转给工厂。",
  "bookingLots.error.book_factory_unauthorized":
    "Book 负责人是未经 Wellmix 授权的工厂。请在本Book（或该商品）授权工厂，或选择供应商。",
  "supplierRequests.error.book_factory_unauthorized":
    "Book 负责人是未经 Wellmix 授权的工厂。请在本Book（或该商品）授权工厂，或选择供应商。",
  "quote.error.book_factory_unauthorized":
    "Book 负责人是未经 Wellmix 授权的工厂。请在本Book（或该商品）授权工厂，或选择供应商。",
  "strategy.error.book_factory_unauthorized":
    "Book 负责人是未经 Wellmix 授权的工厂。请在本Book（或该商品）授权工厂，或选择供应商。",
  "supplierPrimacy.error.book_factory_unauthorized":
    "Book 负责人是未经 Wellmix 授权的工厂。请在本Book（或该商品）授权工厂，或选择供应商。",
  "bookingLots.error.book_supplier_no_login":
    "Book 的供应商还没有门户账号。请管理员在其档案中创建账号（已生成待办），然后重试。",
  "supplierRequests.error.book_supplier_no_login":
    "Book 的供应商还没有门户账号。请管理员在其档案中创建账号（已生成待办），然后重试。",
  "quote.error.book_supplier_no_login":
    "Book 的供应商还没有门户账号。请管理员在其档案中创建账号（已生成待办），然后重试。",
  "strategy.error.book_supplier_no_login":
    "Book 的供应商还没有门户账号。请管理员在其档案中创建账号（已生成待办），然后重试。",
  "supplierPrimacy.error.book_supplier_no_login":
    "Book 的供应商还没有门户账号。请管理员在其档案中创建账号（已生成待办），然后重试。",
  "bookingLots.error.book_supplier_no_email":
    "Book 的供应商没有账号，档案中也没有电子邮箱，门户无法自动创建。请填写邮箱或请管理员创建账号。",
  "supplierRequests.error.book_supplier_no_email":
    "Book 的供应商没有账号，档案中也没有电子邮箱，门户无法自动创建。请填写邮箱或请管理员创建账号。",
  "quote.error.book_supplier_no_email":
    "Book 的供应商没有账号，档案中也没有电子邮箱，门户无法自动创建。请填写邮箱或请管理员创建账号。",
  "strategy.error.book_supplier_no_email":
    "Book 的供应商没有账号，档案中也没有电子邮箱，门户无法自动创建。请填写邮箱或请管理员创建账号。",
  "supplierPrimacy.error.book_supplier_no_email":
    "Book 的供应商没有账号，档案中也没有电子邮箱，门户无法自动创建。请填写邮箱或请管理员创建账号。",
  "bookingLots.error.factory_not_authorized":
    "工厂只有在 Wellmix 授权本Book 或产品后才能操作。由供应商负责回复。",
  "supplierRequests.error.factory_not_authorized":
    "工厂只有在 Wellmix 授权本Book 或产品后才能操作。由供应商负责回复。",
  "quote.error.factory_not_authorized":
    "工厂只有在 Wellmix 授权本Book 或产品后才能操作。由供应商负责回复。",
  "strategy.error.factory_not_authorized":
    "工厂只有在 Wellmix 授权本Book 或产品后才能操作。由供应商负责回复。",
  "supplierPrimacy.error.factory_not_authorized":
    "工厂只有在 Wellmix 授权本Book 或产品后才能操作。由供应商负责回复。",
  "bookingLots.error.factory_invalid": "该档案不是工厂。",
  "supplierRequests.error.factory_invalid": "该档案不是工厂。",
  "quote.error.factory_invalid": "该档案不是工厂。",
  "strategy.error.factory_invalid": "该档案不是工厂。",
  "supplierPrimacy.error.factory_invalid": "该档案不是工厂。",
  "supplierPrimacy.task.title": "为供应商 {name} 创建账号",
  "supplierPrimacy.task.detail":
    "Book  {books}：没有账号，Book 无法关闭，Pre-order 也无法发出。",
  "tasks.group.supplier_login": "待创建供应商账号",
  "strategy.issue.factory_unauthorized": "工厂未获 Wellmix 对该产品的授权",
  "supplierPrimacy.settings.label": "自动创建供应商账号",
  "supplierPrimacy.settings.hint":
    "否（默认）：供应商没有账号时，Book 无法关闭、Pre-order 无法发出，由管理员创建账号。是：门户届时按档案邮箱自动创建账号，并发送设置密码的邮件。",
  "supplierPrimacy.alert.noLogin":
    "Book 的供应商没有门户账号：在创建账号之前，Book 无法关闭，Pre-order 也无法发出。",
  "supplierPrimacy.alert.noSupplier":
    "Book 没有供应商：必须有供应商才能关闭。供应商一方由供应商操作；工厂需授权。",
  "supplierPrimacy.alert.factoryPartner":
    "Book 负责人是工厂：只有获得下方授权才能操作。否则Book 无法关闭。",
  "supplierPrimacy.factory.title": "工厂授权",
  "supplierPrimacy.factory.hint":
    "供应商一方由供应商操作。工厂即使有账号也只能查看，除非 Wellmix 在此授权（管理员和锁定该Book 的分析员）。",
  "supplierPrimacy.factory.book": "{name}（本Book ）",
  "supplierPrimacy.factory.item": "{name}（本商品）",
  "supplierPrimacy.factory.on": "已授权",
  "supplierPrimacy.factory.off": "未授权（仅查看）",
  "supplierPrimacy.factory.authorize": "授权",
  "supplierPrimacy.factory.revoke": "撤销授权",
  "supplierPrimacy.factory.saved": "工厂授权已保存。",
  "supplierPrimacy.factory.products": "获授权的工厂",
  "supplierPrimacy.factory.productsHint":
    "只有获授权的工厂会收到该产品的报价邀请并回复。供应商一方由供应商操作。",
  "supplierPrimacy.factory.none": "没有获授权的工厂。",
  "supplierPrimacy.factory.pick": "选择工厂",
  "supplierPrimacy.factory.readonly":
    "Wellmix 未授权贵公司（工厂）在此操作：您可以查看。由供应商回复。",
};
