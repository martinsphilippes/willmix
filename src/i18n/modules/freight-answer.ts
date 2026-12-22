/**
 * Dicionário do módulo "freight-answer" (dono, 22/12/2026;
 * docs/FREIGHT_BOOKING.md): a Solicitação de Booking do lado do agente de
 * carga. Mesmas chaves em pt, en e zh.
 */
export const pt = {
  "tasks.group.freight_answer": "Responder o booking",
  "freightBooking.task.answer.title": "Responder a Solicitação de Booking #{n}",
  "freightBooking.task.redo.title": "Refazer o booking da solicitação #{n}",
  "freightBooking.task.answer.detail":
    "{from} → {to}: {containers} container(s), {orders} pedido(s), carga pronta em {date}",
  "freightBooking.task.answer.detailAir":
    "{from} → {to}, por aéreo: {orders} pedido(s), carga pronta em {date}",
  "freightBooking.task.declined.title":
    "O agente não consegue reservar: trocar o agente ou a data da Solicitação de Booking #{n}",
  "freightAnswer.tab.answer": "A responder",
  "freightAnswer.tab.review": "Em conferência na Wellmix",
  "freightAnswer.tab.confirmed": "Confirmadas",
  "freightAnswer.tab.all": "Todas",
  "freightAnswer.state.answer": "Aguardando o booking",
  "freightAnswer.state.redo": "Booking recusado, a refazer",
  "freightAnswer.state.review": "Respondida, em conferência",
  "freightAnswer.state.confirmed": "Booking confirmado",
  "freightAnswer.state.declined": "O agente não consegue reservar",
  "freightAnswer.due": "responder até {date}",
  "freightAnswer.late": "atrasada: o prazo era {date}",
  "freightAnswer.reply": "Responder",
  "freightAnswer.empty": "Nenhuma solicitação nesta situação.",
  "freightAnswer.route": "Rota",
  "freightAnswer.weight": "Peso (kg)",
  "freightAnswer.cargo": "Carga",
  "freightAnswer.total": "Total",
  "freightAnswer.vessel": "Armador, navio e viagem",
  "freightAnswer.flight": "Companhia aérea e voo",
  "freightAnswer.etd": "Saída (ETD)",
  "freightAnswer.eta": "Chegada (ETA)",
  "freightAnswer.cutoff": "Limite para entregar a carga",
  "freightAnswer.cutoffOptional": "Limite para entregar a carga (se já souber)",
  "freightAnswer.decline": "Não consigo reservar",
  "freightAnswer.declineHint":
    "A solicitação volta para a Wellmix, que troca o agente ou a data.",
  "freightAnswer.declineReason": "Motivo",
  "freightAnswer.declineSend": "Devolver à Wellmix",
  "freightAnswer.declinedNotice":
    "{agent} não consegue reservar ({date}): {reason}. Troque o agente ou a data da carga pronta e envie de novo.",
  "freightAnswer.loose.title": "Pedidos com o booking no próprio pedido",
  "freightAnswer.loose.hint":
    "Estes pedidos não vieram numa solicitação: o booking é respondido em cada um.",
  "freightBooking.done.declined": "Solicitação devolvida à Wellmix.",
  "freightBooking.error.freight_booking_voyage_eta":
    "A chegada não pode ser antes da saída.",
  "freightBooking.error.freight_booking_voyage_cutoff":
    "O limite para entregar a carga não pode ser depois da saída.",
  "freightBooking.notify.late.subject":
    "Solicitação de Booking #{n}: resposta atrasada",
  "freightBooking.notify.late.body":
    "O prazo para o agente de carga responder o booking passou.",
  "freightBooking.notify.declined.subject":
    "Solicitação de Booking #{n}: o agente não consegue reservar",
  "freightBooking.notify.declined.body":
    "{agent}: {reason}. Troque o agente ou a data e envie de novo.",
  "freightBooking.settings.bookingAnswer":
    "Prazo do agente de carga para responder o booking (dias)",
};

export const en: Record<keyof typeof pt, string> = {
  "tasks.group.freight_answer": "Answer the booking",
  "freightBooking.task.answer.title": "Answer Booking Request #{n}",
  "freightBooking.task.redo.title": "Redo the booking of request #{n}",
  "freightBooking.task.answer.detail":
    "{from} → {to}: {containers} container(s), {orders} order(s), cargo ready on {date}",
  "freightBooking.task.answer.detailAir":
    "{from} → {to}, by air: {orders} order(s), cargo ready on {date}",
  "freightBooking.task.declined.title":
    "The forwarder cannot reserve the space: change the forwarder or the date of Booking Request #{n}",
  "freightAnswer.tab.answer": "To answer",
  "freightAnswer.tab.review": "Under Wellmix review",
  "freightAnswer.tab.confirmed": "Confirmed",
  "freightAnswer.tab.all": "All",
  "freightAnswer.state.answer": "Waiting for the booking",
  "freightAnswer.state.redo": "Booking rejected, to redo",
  "freightAnswer.state.review": "Answered, under review",
  "freightAnswer.state.confirmed": "Booking confirmed",
  "freightAnswer.state.declined": "The forwarder cannot reserve the space",
  "freightAnswer.due": "answer by {date}",
  "freightAnswer.late": "late: it was due on {date}",
  "freightAnswer.reply": "Answer",
  "freightAnswer.empty": "No request in this situation.",
  "freightAnswer.route": "Route",
  "freightAnswer.weight": "Weight (kg)",
  "freightAnswer.cargo": "Cargo",
  "freightAnswer.total": "Total",
  "freightAnswer.vessel": "Carrier, vessel and voyage",
  "freightAnswer.flight": "Airline and flight",
  "freightAnswer.etd": "Departure (ETD)",
  "freightAnswer.eta": "Arrival (ETA)",
  "freightAnswer.cutoff": "Cargo cut-off",
  "freightAnswer.cutoffOptional": "Cargo cut-off (if known)",
  "freightAnswer.decline": "I cannot reserve the space",
  "freightAnswer.declineHint":
    "The request goes back to Wellmix, which changes the forwarder or the date.",
  "freightAnswer.declineReason": "Reason",
  "freightAnswer.declineSend": "Return to Wellmix",
  "freightAnswer.declinedNotice":
    "{agent} cannot reserve the space ({date}): {reason}. Change the forwarder or the cargo ready date and send it again.",
  "freightAnswer.loose.title": "Orders with the booking on the order itself",
  "freightAnswer.loose.hint":
    "These orders did not come in a request: answer the booking in each one.",
  "freightBooking.done.declined": "Request returned to Wellmix.",
  "freightBooking.error.freight_booking_voyage_eta":
    "The arrival cannot be before the departure.",
  "freightBooking.error.freight_booking_voyage_cutoff":
    "The cargo cut-off cannot be after the departure.",
  "freightBooking.notify.late.subject": "Booking Request #{n}: late answer",
  "freightBooking.notify.late.body":
    "The deadline for the forwarder to answer the booking has passed.",
  "freightBooking.notify.declined.subject":
    "Booking Request #{n}: the forwarder cannot reserve the space",
  "freightBooking.notify.declined.body":
    "{agent}: {reason}. Change the forwarder or the date and send it again.",
  "freightBooking.settings.bookingAnswer":
    "Deadline for the forwarder to answer the booking (days)",
};

export const zh: Record<keyof typeof pt, string> = {
  "tasks.group.freight_answer": "回复订舱",
  "freightBooking.task.answer.title": "回复订舱申请 #{n}",
  "freightBooking.task.redo.title": "重新提交订舱申请 #{n}",
  "freightBooking.task.answer.detail":
    "{from} → {to}：{containers} 个集装箱，{orders} 个订单，货好日期 {date}",
  "freightBooking.task.answer.detailAir":
    "{from} → {to}，空运：{orders} 个订单，货好日期 {date}",
  "freightBooking.task.declined.title":
    "货代无法订舱：请更换订舱申请 #{n} 的货代或日期",
  "freightAnswer.tab.answer": "待回复",
  "freightAnswer.tab.review": "Wellmix 审核中",
  "freightAnswer.tab.confirmed": "已确认",
  "freightAnswer.tab.all": "全部",
  "freightAnswer.state.answer": "等待订舱",
  "freightAnswer.state.redo": "订舱被退回，需重做",
  "freightAnswer.state.review": "已回复，审核中",
  "freightAnswer.state.confirmed": "订舱已确认",
  "freightAnswer.state.declined": "货代无法订舱",
  "freightAnswer.due": "请于 {date} 前回复",
  "freightAnswer.late": "已逾期：期限为 {date}",
  "freightAnswer.reply": "回复",
  "freightAnswer.empty": "没有此状态的申请。",
  "freightAnswer.route": "航线",
  "freightAnswer.weight": "重量 (kg)",
  "freightAnswer.cargo": "货物",
  "freightAnswer.total": "合计",
  "freightAnswer.vessel": "船公司、船名和航次",
  "freightAnswer.flight": "航空公司和航班",
  "freightAnswer.etd": "离港 (ETD)",
  "freightAnswer.eta": "到港 (ETA)",
  "freightAnswer.cutoff": "截货日期",
  "freightAnswer.cutoffOptional": "截货日期（如已知）",
  "freightAnswer.decline": "无法订舱",
  "freightAnswer.declineHint": "申请将退回 Wellmix，由其更换货代或日期。",
  "freightAnswer.declineReason": "原因",
  "freightAnswer.declineSend": "退回 Wellmix",
  "freightAnswer.declinedNotice":
    "{agent} 无法订舱（{date}）：{reason}。请更换货代或货好日期后重新发送。",
  "freightAnswer.loose.title": "在订单内订舱的订单",
  "freightAnswer.loose.hint": "这些订单不在订舱申请中：请在各订单内回复订舱。",
  "freightBooking.done.declined": "申请已退回 Wellmix。",
  "freightBooking.error.freight_booking_voyage_eta":
    "到港日期不能早于离港日期。",
  "freightBooking.error.freight_booking_voyage_cutoff":
    "截货日期不能晚于离港日期。",
  "freightBooking.notify.late.subject": "订舱申请 #{n}：回复逾期",
  "freightBooking.notify.late.body": "货代回复订舱的期限已过。",
  "freightBooking.notify.declined.subject": "订舱申请 #{n}：货代无法订舱",
  "freightBooking.notify.declined.body":
    "{agent}：{reason}。请更换货代或日期后重新发送。",
  "freightBooking.settings.bookingAnswer": "货代回复订舱期限（天）",
};
