const TEXT = {
    loading: ["Opening Dynarock Sales", ""],
    offline: [
        "Can’t reach Dynarock Sales",
        "Check the internet connection. The app reconnects by itself, and unsent drafts are kept.",
    ],
    server: ["Dynarock Sales isn’t answering", "The server may be restarting. The app tries again by itself."],
    crashed: ["The page stopped working", "Nothing you saved is lost. Open it again to carry on."],
};

const params = new URLSearchParams(location.search);
const state = params.get("state") in TEXT ? params.get("state") : "loading";
const [title, text] = TEXT[state];
document.getElementById("title").textContent = title;
document.getElementById("text").textContent = text;
if (state !== "loading") {
    const retry = document.getElementById("retry");
    retry.href = params.get("app");
    retry.hidden = false;
    retry.focus();
    document.getElementById("bar").hidden = state === "crashed";
}
