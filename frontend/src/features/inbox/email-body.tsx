"use client";

import DOMPurify from "dompurify";
import { ImageOff } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Item } from "@/components/ui/item";
import { usePreferences } from "@/hooks/use-preferences";
import { api, type MessageAttachment } from "@/lib/api";
import { cn } from "@/lib/utils";

const QUOTES = ".gmail_quote, .ds-quote, blockquote[type=cite], #appendonsend, .moz-cite-prefix, #divRplyFwdMsg";
const OWN_INK = /color:\s*#1f2937;?/gi;
const OWN_MUTED = /color:\s*#6b7280/gi;
const STYLED = /bgcolor=|background(-color)?\s*:|[^-\w]color\s*:|<font[^>]+color/i;
const DARK_MEDIA = /@media[^{]*prefers-color-scheme:\s*dark[^{]*\{/gi;

interface Prepared {
    styles: string;
    body: string;
    hasQuotes: boolean;
    hasRemote: boolean;
    cids: string[];
    dark: boolean;
}

function prepare(html: string, darkTheme: boolean): Prepared {
    const source = darkTheme ? html.replace(OWN_INK, "").replace(OWN_MUTED, "color:#a1a1a1") : html;
    const clean = DOMPurify.sanitize(source, {
        WHOLE_DOCUMENT: true,
        ADD_TAGS: ["style"],
        ADD_ATTR: ["target"],
        FORBID_TAGS: [
            "form",
            "input",
            "button",
            "textarea",
            "select",
            "iframe",
            "object",
            "embed",
            "video",
            "audio",
            "link",
            "meta",
            "base",
        ],
    });
    const supportsDark = DARK_MEDIA.test(clean);
    DARK_MEDIA.lastIndex = 0;
    const doc = new DOMParser().parseFromString(clean, "text/html");
    const styles = [...doc.querySelectorAll("style")]
        .map((s) => {
            const css = s.textContent ?? "";
            s.remove();
            return css.replace(DARK_MEDIA, darkTheme ? "@media all{" : "@media not all{").replace(/<\//g, "");
        })
        .join("\n");
    const cids: string[] = [];
    for (const img of doc.querySelectorAll<HTMLImageElement>("img")) {
        const src = img.getAttribute("src") ?? "";
        if (/^cid:/i.test(src)) {
            const cid = decodeURIComponent(src.slice(4)).replace(/^<|>$/g, "");
            img.removeAttribute("src");
            img.setAttribute("data-cid", cid);
            cids.push(cid);
        }
        img.removeAttribute("srcset");
    }
    for (const a of doc.querySelectorAll<HTMLAnchorElement>("a[href]")) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.title ||= a.getAttribute("href") ?? "";
    }
    const bodyStyle = [
        doc.body.getAttribute("style") ?? "",
        doc.body.getAttribute("bgcolor") ? `background:${doc.body.getAttribute("bgcolor")}` : "",
    ]
        .filter(Boolean)
        .join(";")
        .replace(/"/g, "'")
        .replace(/(^|;)\s*(height|min-height|width|overflow[-xy]*|position)\s*:[^;]*/gi, "$1");
    const body = `<div style="${bodyStyle}">${doc.body.innerHTML}</div>`;
    const dark = darkTheme && (supportsDark || !STYLED.test(`${styles}${body}`));
    return {
        styles,
        body,
        hasQuotes: Boolean(doc.querySelector(QUOTES)),
        hasRemote: /(src|background)\s*=\s*["']?https?:|url\(\s*["']?https?:/i.test(`${styles}${body}`),
        cids,
        dark,
    };
}

const frameDocument = (mail: Prepared, images: boolean) => `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:${images ? " https: http:" : ""}; style-src 'unsafe-inline'; font-src data:${images ? " https:" : ""}">
<base target="_blank">
<style>
:root{color-scheme:${mail.dark ? "dark" : "light"}}
html,body{margin:0;padding:0;overflow:hidden;background:${mail.dark ? "transparent" : "#fff"};color:${mail.dark ? "#fafafa" : "#1f1f1f"};font:14px/1.55 "Segoe UI",Roboto,Arial,sans-serif;overflow-wrap:break-word}
#mail-root{display:flow-root;padding:2px}
img{max-width:100%}
img[data-cid]:not([src]){display:none}
a{color:${mail.dark ? "#5cc0f7" : "#0b57d0"}}
blockquote{margin:0 0 0 .8ex;border-left:1px solid ${mail.dark ? "#3d3d3d" : "#ccc"};padding-left:1ex}
pre{white-space:pre-wrap}
</style><style>${mail.styles}</style>
<style>[data-layout] .em-outer{padding:0!important;text-align:left!important}
[data-layout] .em-pad{padding-left:0!important;padding-right:0!important}
[data-layout] .em-card,[data-layout] .em-bg,[data-layout].em-bg{border:0!important;background:transparent!important}
[data-layout] li>p{margin:0!important}${mail.dark ? "[data-layout] .em-text span{color:inherit!important}" : ""}</style>
<style>html:not([data-quotes]) :is(${QUOTES}){display:none!important}</style>
</head><body><div id="mail-root">${mail.body}</div></body></html>`;

export function EmailBody({
    html,
    messageId,
    attachments = [],
}: {
    html: string;
    messageId?: string;
    attachments?: MessageAttachment[];
}) {
    const ref = useRef<HTMLIFrameElement>(null);
    const { resolvedTheme } = useTheme();
    const { remoteImages } = usePreferences();
    const [height, setHeight] = useState(48);
    const [showQuotes, setShowQuotes] = useState(false);
    const [allowImages, setAllowImages] = useState(false);
    const [loads, setLoads] = useState(0);

    const mail = useMemo(() => prepare(html, resolvedTheme === "dark"), [html, resolvedTheme]);
    const images = remoteImages === "always" || allowImages;
    const srcDoc = useMemo(() => frameDocument(mail, images), [mail, images]);

    useEffect(() => {
        const frame = ref.current;
        if (!frame) return;
        let observer: ResizeObserver | undefined;
        const onKey = (e: KeyboardEvent) => {
            const copy = new KeyboardEvent("keydown", {
                key: e.key,
                ctrlKey: e.ctrlKey,
                metaKey: e.metaKey,
                shiftKey: e.shiftKey,
                altKey: e.altKey,
                bubbles: true,
                cancelable: true,
            });
            if (!window.dispatchEvent(copy)) e.preventDefault();
        };
        const onLoad = () => {
            const doc = frame.contentDocument;
            const root = doc?.getElementById("mail-root");
            if (!doc || !root) return;
            const fit = () => {
                root.style.zoom = "1";
                const available = frame.clientWidth;
                const needed = root.scrollWidth;
                if (available > 0 && needed > available + 2)
                    root.style.zoom = String(Math.max(0.45, available / needed));
                setHeight(Math.max(24, Math.ceil(root.getBoundingClientRect().height) + 4));
            };
            fit();
            observer?.disconnect();
            let width = frame.clientWidth;
            observer = new ResizeObserver(() => {
                if (frame.clientWidth !== width) {
                    width = frame.clientWidth;
                    fit();
                } else setHeight(Math.max(24, Math.ceil(root.getBoundingClientRect().height) + 4));
            });
            observer.observe(root);
            observer.observe(frame);
            doc.addEventListener("keydown", onKey);
            setLoads((n) => n + 1);
        };
        frame.addEventListener("load", onLoad);
        return () => {
            frame.removeEventListener("load", onLoad);
            observer?.disconnect();
        };
    }, []);

    useEffect(() => {
        ref.current?.contentDocument?.documentElement.toggleAttribute("data-quotes", showQuotes);
    }, [showQuotes, loads]);

    const files = useRef(attachments);
    useEffect(() => {
        files.current = attachments;
    });
    useEffect(() => {
        if (!messageId || mail.cids.length === 0 || loads === 0) return;
        let cancelled = false;
        const urls: string[] = [];
        for (const cid of new Set(mail.cids)) {
            const file = files.current.find((a) => a.contentId?.replace(/^<|>$/g, "") === cid);
            if (!file || !file.mimeType.startsWith("image/")) continue;
            void api.emails
                .attachment(messageId, file.index)
                .then((blob) => {
                    if (cancelled) return;
                    const url = URL.createObjectURL(blob);
                    urls.push(url);
                    for (const img of ref.current?.contentDocument?.querySelectorAll<HTMLImageElement>(
                        "img[data-cid]",
                    ) ?? [])
                        if (img.dataset.cid === cid) img.src = url;
                })
                .catch(() => undefined);
        }
        return () => {
            cancelled = true;
            urls.forEach((url) => URL.revokeObjectURL(url));
        };
    }, [messageId, mail, loads]);

    return (
        <div>
            {mail.hasRemote && !images && (
                <Item variant="muted" size="xs" className="mb-2 border-border py-1 text-xs text-muted-foreground">
                    <ImageOff className="size-3.5" aria-hidden />
                    Pictures are hidden.
                    <Button variant="link" size="xs" className="h-5 px-0" onClick={() => setAllowImages(true)}>
                        Show pictures
                    </Button>
                </Item>
            )}
            <div className={cn("overflow-hidden rounded-md", !mail.dark && "bg-white dark:p-3")}>
                <iframe
                    ref={ref}
                    title="Email content"
                    sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                    srcDoc={srcDoc}
                    className="block w-full"
                    style={{ height }}
                />
            </div>
            {mail.hasQuotes && (
                <Button
                    variant="outline"
                    size="xs"
                    className="mt-2 font-normal text-muted-foreground"
                    onClick={() => setShowQuotes((v) => !v)}
                    aria-expanded={showQuotes}
                >
                    {showQuotes ? "Hide earlier messages" : "Show earlier messages"}
                </Button>
            )}
        </div>
    );
}
