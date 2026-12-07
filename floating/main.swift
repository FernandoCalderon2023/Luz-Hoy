import Cocoa

let API = "http://192.168.0.103:8765/api/data"
let ICON = "/Users/fernandocalderon/Documents/LUZ/Luz-Hoy/public/icon.jpg"

class AppDelegate: NSObject, NSApplicationDelegate {
    var bubble: NSPanel!
    var panel: NSPanel!
    var textView: NSTextView!
    var areaPop: NSPopUpButton!
    var depPop: NSPopUpButton!
    var status: NSTextField!

    func applicationDidFinishLaunching(_ note: Notification) {
        NSApp.setActivationPolicy(.accessory)
        makeBubble()
        makePanel()
    }

    func makeBubble() {
        let r = NSRect(x: NSScreen.main!.frame.width - 110, y: 120, width: 76, height: 76)
        bubble = NSPanel(contentRect: r, styleMask: [.borderless, .nonactivatingPanel],
                         backing: .buffered, defer: false)
        bubble.level = .floating
        bubble.isFloatingPanel = true
        bubble.backgroundColor = .clear
        bubble.isOpaque = false
        bubble.hasShadow = true
        bubble.isMovableByWindowBackground = true
        bubble.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        let img = NSImageView(frame: NSRect(x: 0, y: 0, width: 76, height: 76))
        img.image = NSImage(contentsOfFile: ICON)
        img.imageScaling = .scaleProportionallyUpOrDown
        img.wantsLayer = true
        img.layer?.cornerRadius = 38
        img.layer?.masksToBounds = true
        let btn = NSButton(frame: img.frame)
        btn.isBordered = false
        btn.title = ""
        btn.target = self
        btn.action = #selector(togglePanel)
        bubble.contentView?.addSubview(img)
        bubble.contentView?.addSubview(btn)
        bubble.orderFrontRegardless()
    }

    func makePanel() {
        let r = NSRect(x: NSScreen.main!.frame.width - 430, y: 210, width: 330, height: 300)
        panel = NSPanel(contentRect: r, styleMask: [.titled, .closable, .nonactivatingPanel],
                        backing: .buffered, defer: false)
        panel.title = "Candy · Hablar con Muse"
        panel.level = .floating
        panel.isFloatingPanel = true
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
        let v = NSView(frame: r)
        let title = label("Escríbeme o díctame tu tarea:", 20, 262)
        textView = NSTextView(frame: NSRect(x: 20, y: 150, width: 290, height: 100))
        textView.font = .systemFont(ofSize: 14)
        textView.isRichText = false
        let scroll = NSScrollView(frame: textView.frame)
        scroll.documentView = textView
        scroll.hasVerticalScroller = true
        scroll.borderType = .bezelBorder
        areaPop = NSPopUpButton(frame: NSRect(x: 20, y: 118, width: 140, height: 26))
        areaPop.addItems(withTitles: ["Personal", "Trabajo", "Familiar"])
        depPop = NSPopUpButton(frame: NSRect(x: 170, y: 118, width: 140, height: 26))
        depPop.addItems(withTitles: ["Depende de mí", "Tengo que hablar", "Espero respuesta", "Ya respondieron"])
        let add = button("Agregar tarea a mi app", 20, 76, #selector(addTask))
        let ask = button("Pedir a Muse que lo haga", 170, 76, #selector(askClaude))
        let mini = button("Minimizar", 20, 38, #selector(hidePanel))
        let quit = button("Cerrar flotante", 170, 38, #selector(quitApp))
        status = label("Tu pedido se verifica contigo antes de enviarse.", 20, 14)
        status.font = .systemFont(ofSize: 11)
        status.textColor = .secondaryLabelColor
        [title, scroll, areaPop!, depPop!, add, ask, mini, quit, status!].forEach { v.addSubview($0) }
        panel.contentView = v
    }

    func label(_ t: String, _ x: CGFloat, _ y: CGFloat) -> NSTextField {
        let l = NSTextField(frame: NSRect(x: x, y: y, width: 290, height: 20))
        l.stringValue = t
        l.isBordered = false
        l.backgroundColor = .clear
        l.isEditable = false
        return l
    }
    func button(_ t: String, _ x: CGFloat, _ y: CGFloat, _ a: Selector) -> NSButton {
        let b = NSButton(frame: NSRect(x: x, y: y, width: 140, height: 30))
        b.title = t
        b.bezelStyle = .rounded
        b.target = self
        b.action = a
        b.font = .systemFont(ofSize: 11)
        return b
    }

    @objc func togglePanel() {
        if panel.isVisible { panel.orderOut(nil) } else { panel.orderFrontRegardless(); NSApp.activate(ignoringOtherApps: true) }
    }
    @objc func hidePanel() { panel.orderOut(nil) }
    @objc func quitApp() { NSApp.terminate(nil) }

    @objc func askClaude() {
        let t = textView.string.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !t.isEmpty else { status.stringValue = "Primero escribe o dicta tu pedido."; return }
        let msg = "Hola Muse, haz esta tarea por mí en mi Mac y verifícala conmigo antes de enviar o cambiar algo:\n\(t)"
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(msg, forType: .string)
        status.stringValue = "Pedido copiado. Se abre Muse: pégalo ahí."
        NSWorkspace.shared.open(URL(string: "https://claude.ai/new")!)
    }

    @objc func addTask() {
        let t = textView.string.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !t.isEmpty else { status.stringValue = "Primero escribe o dicta la tarea."; return }
        status.stringValue = "Guardando en tu app…"
        let depMap = ["Depende de mí": "mia", "Tengo que hablar": "hablar", "Espero respuesta": "espera", "Ya respondieron": "respondida"]
        let area = areaPop.titleOfSelectedItem ?? "Personal"
        let dep = depMap[depPop.titleOfSelectedItem ?? "Depende de mí"] ?? "mia"
        guard let url = URL(string: API) else { return }
        URLSession.shared.dataTask(with: url) { data, _, _ in
            guard let data = data, var obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
                DispatchQueue.main.async { self.status.stringValue = "Sin conexión con tu app: ábrela en la Mac." }
                return
            }
            var tasks = obj["tasks"] as? [[String: Any]] ?? []
            let id = "t" + String(Int(Date().timeIntervalSince1970 * 1000), radix: 36)
            tasks.append(["id": id, "t": t, "done": false, "goalId": NSNull(), "color": "#b9a5e3",
                          "area": area, "dep": dep, "who": ""])
            obj["tasks"] = tasks
            var req = URLRequest(url: url)
            req.httpMethod = "POST"
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try? JSONSerialization.data(withJSONObject: obj)
            URLSession.shared.dataTask(with: req) { _, _, _ in
                DispatchQueue.main.async {
                    self.status.stringValue = "Tarea agregada: se ve en tu Mac y tu celular."
                    self.textView.string = ""
                }
            }.resume()
        }.resume()
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.run()
