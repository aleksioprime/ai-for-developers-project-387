import "./upcoming.css";
import { interval } from "./booking.ts";
import { type Booking, type Meeting, upcoming } from "./sdk/index.ts";

const dateLabel = new Intl.DateTimeFormat("ru-RU", { dateStyle: "long", timeZone: "UTC" });

function entry(call: Booking) {
  const item = document.createElement("li");
  const time = document.createElement("time");
  time.dateTime = `${call.date}T${call.time}:00+03:00`;
  time.textContent = `${dateLabel.format(new Date(call.date))} · ${interval(call)}`;
  const title = document.createElement("strong");
  title.textContent = call.title;
  const guest = document.createElement("span");
  guest.textContent = call.guest;
  item.append(time, title, guest);
  return item;
}

function meetingOptions(catalog: Meeting[], selected: string) {
  const groups = new Map<string, HTMLOptionElement[]>();
  const options = catalog.map(({ title, duration, id }) => {
    const option = new Option(`${title} · ${duration} мин`, id, false, id === selected);
    const group = groups.get(option.text) ?? [];
    group.push(option);
    groups.set(option.text, group);
    return option;
  });
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    for (const [index, option] of group.entries()) {
      option.text += ` №${index + 1}`;
    }
  }
  return options;
}

export function showUpcoming(page: HTMLElement, loadCatalog: () => Promise<Meeting[] | undefined>) {
  const section = document.createElement("section");
  section.className = "upcoming";
  section.setAttribute("aria-labelledby", "calls-title");
  section.innerHTML = '<h2 id="calls-title">Предстоящие звонки</h2>';
  const reload = document.createElement("button");
  reload.type = "button";
  reload.textContent = "Обновить";
  const label = document.createElement("label");
  label.textContent = "Тип встречи";
  const filter = document.createElement("select");
  label.append(filter);
  const results = document.createElement("div");
  results.setAttribute("aria-live", "polite");
  section.append(reload, label, results);
  page.append(section);
  let calls: Booking[] = [];
  function render() {
    if (!calls.length) {
      results.textContent = "Предстоящих звонков пока нет.";
      return;
    }
    const selected = filter.value;
    const visible = selected ? calls.filter((call) => call.meetingId === selected) : calls;
    if (!visible.length) {
      results.textContent = "Для этого типа встреч пока нет звонков.";
      return;
    }
    const list = document.createElement("ol");
    list.append(...visible.map(entry));
    results.replaceChildren(list);
  }

  async function refresh() {
    filter.disabled = true;
    reload.disabled = true;
    results.textContent = "Загружаем записи…";
    try {
      const [catalog, bookings] = await Promise.all([loadCatalog(), upcoming()]);
      if (!catalog || !bookings.data) throw Error("Нет данных календаря");
      filter.replaceChildren(new Option("Все типы", ""), ...meetingOptions(catalog, filter.value));
      calls = bookings.data;
      filter.disabled = false;
      render();
    } catch {
      results.textContent = "Не удалось загрузить записи. Повторите попытку.";
    } finally {
      reload.disabled = false;
    }
  }
  filter.addEventListener("change", render);
  let pending = refresh();
  function queueRefresh() {
    pending = pending.then(refresh);
    return pending;
  }
  reload.addEventListener("click", queueRefresh);
  return queueRefresh;
}
