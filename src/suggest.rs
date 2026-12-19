//! Подсказки поисковой системы для адресной строки: то, что люди чаще ищут следом.
//! Запрос идёт в фоновом потоке через curl.exe — сеть не задерживает ввод.

use serde_json::Value;

/// Фоновый поток: устаревшие запросы пропускаются — берётся последний.
pub struct Worker(std::sync::mpsc::Sender<(u64, String, String)>);

impl Worker {
    pub fn start(done: impl Fn(u64, Vec<String>) + Send + 'static) -> Self {
        let (tx, rx) = std::sync::mpsc::channel::<(u64, String, String)>();
        std::thread::Builder::new()
            .name("suggest".into())
            .spawn(move || {
                while let Ok(mut job) = rx.recv() {
                    while let Ok(newer) = rx.try_recv() {
                        job = newer;
                    }
                    done(job.0, fetch(&job.1, &job.2));
                }
            })
            .ok();
        Worker(tx)
    }

    pub fn ask(&self, seq: u64, engine: &str, query: &str) {
        let _ = self.0.send((seq, engine.to_string(), query.to_string()));
    }
}

/// Адрес подсказок выбранной системы. Незнакомый идентификатор — без подсказок.
fn endpoint(engine: &str, query: &str) -> Option<String> {
    let q = crate::percent_encode(query);
    let url = match engine {
        "yandex" => format!("https://suggest.yandex.ru/suggest-ff.cgi?part={q}"),
        "google" => format!("https://suggestqueries.google.com/complete/search?client=firefox&hl=ru&q={q}"),
        "duckduckgo" => format!("https://duckduckgo.com/ac/?q={q}&type=list"),
        _ => return None,
    };
    Some(url)
}

/// Подсказки в том же виде, что отдают все три системы: ["запрос", ["подсказка", …]].
fn fetch(engine: &str, query: &str) -> Vec<String> {
    let query = query.trim();
    if query.chars().count() < 2 {
        return Vec::new();
    }
    let Some(url) = endpoint(engine, query) else { return Vec::new() };
    let Some((body, _)) = crate::icons::curl(&url, 200_000, 5) else { return Vec::new() };
    parse(&body, query)
}

fn parse(body: &[u8], query: &str) -> Vec<String> {
    let Ok(value) = serde_json::from_slice::<Value>(body) else { return Vec::new() };
    let items = value.get(1).and_then(Value::as_array).cloned().unwrap_or_default();
    let lower = query.to_lowercase();
    let mut out: Vec<String> = Vec::new();
    for item in items {
        let text = match &item {
            Value::String(s) => s.clone(),
            Value::Array(pair) => pair.first().and_then(Value::as_str).unwrap_or("").to_string(),
            _ => continue,
        };
        let text: String = text.chars().filter(|c| !c.is_control()).take(120).collect();
        if text.trim().is_empty() || out.iter().any(|t| t.eq_ignore_ascii_case(&text)) {
            continue;
        }
        out.push(text);
        if out.len() >= 5 {
            break;
        }
    }
    // сама набранная строка в подсказках не нужна — она уже будет строкой «Искать»
    out.retain(|t| t.to_lowercase() != lower);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_firefox_format() {
        let body = br#"["kot",["\u043a\u043e\u0442\u044b","\u043a\u043e\u0442 \u043c\u0443\u0437\u044b\u043a\u0430","kot"]]"#;
        assert_eq!(parse(body, "kot"), vec!["коты", "кот музыка"]);
        // набранное слово, даже в другой раскладке, в подсказках не повторяется
        assert_eq!(parse(body, "кот"), vec!["коты", "кот музыка", "kot"]);
        assert!(parse(b"not json", "x").is_empty());
    }

    #[test]
    fn endpoints_and_short_queries() {
        assert!(endpoint("google", "a b").unwrap().contains("q=a%20b"));
        assert!(endpoint("yandex", "кот").unwrap().contains("part=%D0%BA"));
        assert!(endpoint("bing", "кот").is_none());
        assert!(fetch("google", "a").is_empty());
    }
}
