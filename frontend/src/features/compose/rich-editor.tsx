"use client";

import { TextAlign } from "@tiptap/extension-text-align";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
    AlignCenter,
    AlignLeft,
    AlignRight,
    Bold,
    ChevronDown,
    Italic,
    Link2,
    List,
    ListOrdered,
    Palette,
    Quote,
    RemoveFormatting,
    Underline,
} from "lucide-react";
import { useEffect, useState } from "react";
import { IconButton } from "@/components/common/icon-button";
import { Tip } from "@/components/common/tip";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Toggle } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";

const COLORS = [
    { value: "#1f2937", label: "Ink" },
    { value: "#0b3a6b", label: "Navy" },
    { value: "#0284c7", label: "Sky" },
    { value: "#15803d", label: "Green" },
    { value: "#b45309", label: "Amber" },
    { value: "#b91c1c", label: "Red" },
];

const hrefOf = (text: string) => {
    const url = text.trim();
    if (/^(https?:|mailto:|tel:)/i.test(url)) return url;
    return /^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(url) ? `mailto:${url}` : `https://${url}`;
};

function LinkButton({ editor, active }: { editor: Editor; active: boolean }) {
    const [open, setOpen] = useState(false);
    const [url, setUrl] = useState("");
    const [text, setText] = useState("");

    const prepare = () => {
        if (active) editor.commands.extendMarkRange("link");
        const { from, to } = editor.state.selection;
        setText(editor.state.doc.textBetween(from, to, " "));
        setUrl((editor.getAttributes("link").href as string | undefined) ?? "");
    };

    const apply = () => {
        const label = text.trim() || url.trim();
        editor
            .chain()
            .focus()
            .insertContent([
                { type: "text", text: label, marks: [{ type: "link", attrs: { href: hrefOf(url) } }] },
                ...(active ? [] : [{ type: "text", text: " " }]),
            ])
            .run();
        setOpen(false);
    };

    return (
        <Popover
            open={open}
            onOpenChange={(next) => {
                if (next) prepare();
                setOpen(next);
            }}
        >
            <Tip label={active ? "Edit link" : "Insert link"}>
                <PopoverTrigger
                    render={
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={active ? "Edit link" : "Insert link"}
                            className={cn(active && "bg-muted")}
                        />
                    }
                >
                    <Link2 aria-hidden />
                </PopoverTrigger>
            </Tip>
            <PopoverContent className="w-80" align="start" side="top">
                <form
                    className="space-y-3"
                    onSubmit={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (url.trim()) apply();
                    }}
                >
                    <Field className="gap-1.5">
                        <FieldLabel htmlFor="link-text">Text to show</FieldLabel>
                        <Input
                            id="link-text"
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            placeholder="Our website"
                        />
                    </Field>
                    <Field className="gap-1.5">
                        <FieldLabel htmlFor="link-url">Link</FieldLabel>
                        <Input
                            id="link-url"
                            value={url}
                            onChange={(e) => setUrl(e.target.value)}
                            placeholder="https://"
                            autoFocus
                        />
                    </Field>
                    <div className="flex justify-end gap-2">
                        {active && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    editor.chain().focus().extendMarkRange("link").unsetLink().run();
                                    setOpen(false);
                                }}
                            >
                                Remove link
                            </Button>
                        )}
                        <Button type="submit" size="sm" disabled={!url.trim()}>
                            {active ? "Update" : "Insert"}
                        </Button>
                    </div>
                </form>
            </PopoverContent>
        </Popover>
    );
}

export function EditorToolbar({ editor, className }: { editor: Editor; className?: string }) {
    const state = useEditorState({
        editor,
        selector: ({ editor: e }) => ({
            bold: e.isActive("bold"),
            italic: e.isActive("italic"),
            underline: e.isActive("underline"),
            bullet: e.isActive("bulletList"),
            ordered: e.isActive("orderedList"),
            quote: e.isActive("blockquote"),
            link: e.isActive("link"),
            heading: e.isActive("heading", { level: 2 }) ? 2 : e.isActive("heading", { level: 3 }) ? 3 : 0,
            align: e.isActive({ textAlign: "center" })
                ? "center"
                : e.isActive({ textAlign: "right" })
                  ? "right"
                  : "left",
            color: (e.getAttributes("textStyle").color as string | undefined) ?? null,
        }),
    });
    const chain = () => editor.chain().focus();
    const toggles = [
        { key: "bold", icon: Bold, label: "Bold (Ctrl B)", run: () => chain().toggleBold().run() },
        { key: "italic", icon: Italic, label: "Italic (Ctrl I)", run: () => chain().toggleItalic().run() },
        { key: "underline", icon: Underline, label: "Underline (Ctrl U)", run: () => chain().toggleUnderline().run() },
    ] as const;
    const blocks = [
        { key: "bullet", icon: List, label: "Bulleted list", run: () => chain().toggleBulletList().run() },
        { key: "ordered", icon: ListOrdered, label: "Numbered list", run: () => chain().toggleOrderedList().run() },
        { key: "quote", icon: Quote, label: "Quote", run: () => chain().toggleBlockquote().run() },
    ] as const;
    const AlignIcon = state.align === "center" ? AlignCenter : state.align === "right" ? AlignRight : AlignLeft;
    const divider = <Separator orientation="vertical" className="mx-1 data-vertical:h-4 data-vertical:self-center" />;

    return (
        <div
            className={cn("flex flex-wrap items-center gap-0.5 border-t px-2 py-1", className)}
            role="toolbar"
            aria-label="Formatting"
        >
            <DropdownMenu>
                <DropdownMenuTrigger
                    render={
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="w-24 justify-between font-normal"
                            aria-label="Text style"
                        />
                    }
                >
                    {state.heading === 2 ? "Heading" : state.heading === 3 ? "Subheading" : "Normal"}
                    <ChevronDown className="size-3" aria-hidden />
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="start" className="min-w-36">
                    <DropdownMenuItem onClick={() => chain().setParagraph().run()}>Normal</DropdownMenuItem>
                    <DropdownMenuItem
                        className="text-lg font-bold"
                        onClick={() => chain().setHeading({ level: 2 }).run()}
                    >
                        Heading
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        className="text-base font-bold"
                        onClick={() => chain().setHeading({ level: 3 }).run()}
                    >
                        Subheading
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            {divider}
            {toggles.map(({ key, icon: Icon, label, run }) => (
                <Tip key={key} label={label}>
                    <Toggle size="sm" pressed={state[key]} onPressedChange={run} aria-label={label}>
                        <Icon aria-hidden />
                    </Toggle>
                </Tip>
            ))}
            <DropdownMenu>
                <Tip label="Text colour">
                    <DropdownMenuTrigger
                        render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Text colour" />}
                    >
                        <Palette aria-hidden style={{ color: state.color ?? undefined }} />
                    </DropdownMenuTrigger>
                </Tip>
                <DropdownMenuContent side="top" align="start" className="min-w-36">
                    {COLORS.map((c) => (
                        <DropdownMenuItem key={c.value} onClick={() => chain().setColor(c.value).run()}>
                            <span className="size-3.5 rounded-full" style={{ background: c.value }} aria-hidden />
                            {c.label}
                        </DropdownMenuItem>
                    ))}
                    <DropdownMenuItem onClick={() => chain().unsetColor().run()}>Default colour</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            {divider}
            {blocks.map(({ key, icon: Icon, label, run }) => (
                <Tip key={key} label={label}>
                    <Toggle size="sm" pressed={state[key]} onPressedChange={run} aria-label={label}>
                        <Icon aria-hidden />
                    </Toggle>
                </Tip>
            ))}
            <DropdownMenu>
                <Tip label="Align">
                    <DropdownMenuTrigger
                        render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Align" />}
                    >
                        <AlignIcon aria-hidden />
                    </DropdownMenuTrigger>
                </Tip>
                <DropdownMenuContent side="top" align="start" className="min-w-32">
                    <DropdownMenuItem onClick={() => chain().setTextAlign("left").run()}>
                        <AlignLeft aria-hidden />
                        Left
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => chain().setTextAlign("center").run()}>
                        <AlignCenter aria-hidden />
                        Centre
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => chain().setTextAlign("right").run()}>
                        <AlignRight aria-hidden />
                        Right
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            {divider}
            <LinkButton editor={editor} active={state.link} />
            <IconButton
                label="Clear formatting"
                onClick={() => chain().unsetAllMarks().clearNodes().unsetTextAlign().run()}
            >
                <RemoveFormatting aria-hidden />
            </IconButton>
        </div>
    );
}

export function RichEditor({
    initialHtml,
    onChange,
    placeholder = "Write your email…",
    className,
    autoFocus,
    onEditor,
    toolbar = true,
    minHeight = "min-h-32",
    label = "Email body",
    onFiles,
}: {
    initialHtml: string;
    onChange: (html: string) => void;
    placeholder?: string;
    className?: string;
    autoFocus?: boolean;
    onEditor?: (editor: Editor) => void;
    toolbar?: boolean;
    minHeight?: string;
    label?: string;
    onFiles?: (files: File[]) => void;
}) {
    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: { levels: [1, 2, 3] },
                link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
            }),
            Placeholder.configure({ placeholder }),
            TextAlign.configure({ types: ["heading", "paragraph"] }),
            TextStyle,
            Color,
        ],
        content: initialHtml,
        immediatelyRender: false,
        autofocus: autoFocus ? "start" : false,
        editorProps: {
            attributes: {
                class: cn("email-editor px-3 py-2.5 outline-none", minHeight),
                "aria-label": label,
            },
            handleKeyDown: (_view, event) => event.key === "Enter" && (event.ctrlKey || event.metaKey),
        },
        onUpdate: ({ editor: e }) => onChange(e.getHTML()),
    });

    useEffect(() => {
        if (editor) onEditor?.(editor);
    }, [editor, onEditor]);

    if (!editor) return <div className={cn(minHeight, className)} />;

    return (
        <div className={cn("flex min-h-0 flex-col", className)}>
            <div
                className="min-h-0 flex-1 cursor-text overflow-y-auto"
                onClick={(e) => {
                    if (e.target === e.currentTarget) editor.commands.focus("end");
                }}
                onPasteCapture={(e) => {
                    const files = Array.from(e.clipboardData.files);
                    if (files.length === 0 || !onFiles) return;
                    e.preventDefault();
                    e.stopPropagation();
                    onFiles(files);
                }}
            >
                <EditorContent editor={editor} />
            </div>
            {toolbar && <EditorToolbar editor={editor} />}
        </div>
    );
}
