#import <Cocoa/Cocoa.h>

static NSString *API = @"http://192.168.0.103:8765/api/data";
static NSString *ICONP = @"/Users/fernandocalderon/Documents/LUZ/Luz-Hoy/public/icon.jpg";

@interface AppDelegate : NSObject <NSApplicationDelegate>
@property NSPanel *bubble, *panel;
@property NSTextView *textView;
@property NSPopUpButton *areaPop, *depPop;
@property NSTextField *status;
@end

@implementation AppDelegate
- (NSTextField *)label:(NSString *)t x:(CGFloat)x y:(CGFloat)y {
    NSTextField *l = [[NSTextField alloc] initWithFrame:NSMakeRect(x, y, 290, 20)];
    l.stringValue = t; l.bordered = NO; l.backgroundColor = NSColor.clearColor; l.editable = NO;
    return l;
}
- (NSButton *)button:(NSString *)t x:(CGFloat)x y:(CGFloat)y action:(SEL)a {
    NSButton *b = [[NSButton alloc] initWithFrame:NSMakeRect(x, y, 140, 30)];
    b.title = t; b.bezelStyle = NSBezelStyleRounded; b.target = self; b.action = a;
    b.font = [NSFont systemFontOfSize:11];
    return b;
}
- (void)applicationDidFinishLaunching:(NSNotification *)n {
    [NSApp setActivationPolicy:NSApplicationActivationPolicyAccessory];
    NSRect br = NSMakeRect(NSMaxX(NSScreen.mainScreen.frame) - 190, NSMidY(NSScreen.mainScreen.frame), 168, 52);
    self.bubble = [[NSPanel alloc] initWithContentRect:br styleMask:NSWindowStyleMaskBorderless | NSWindowStyleMaskNonactivatingPanel backing:NSBackingStoreBuffered defer:NO];
    self.bubble.level = NSFloatingWindowLevel;
    self.bubble.backgroundColor = NSColor.clearColor;
    self.bubble.opaque = NO;
    self.bubble.hasShadow = YES;
    self.bubble.movableByWindowBackground = YES;
    self.bubble.collectionBehavior = NSWindowCollectionBehaviorCanJoinAllSpaces | NSWindowCollectionBehaviorFullScreenAuxiliary;
    NSView *pill = [[NSView alloc] initWithFrame:NSMakeRect(0, 0, 168, 52)];
    pill.wantsLayer = YES; pill.layer.backgroundColor = NSColor.whiteColor.CGColor;
    pill.layer.cornerRadius = 26; pill.layer.borderWidth = 1;
    pill.layer.borderColor = [NSColor colorWithCalibratedRed:0.85 green:0.78 blue:0.95 alpha:1].CGColor;
    pill.layer.shadowColor = NSColor.blackColor.CGColor; pill.layer.shadowOpacity = 0.22;
    pill.layer.shadowRadius = 10; pill.layer.shadowOffset = NSMakeSize(0, -3);
    NSImageView *img = [[NSImageView alloc] initWithFrame:NSMakeRect(6, 6, 40, 40)];
    img.image = [[NSImage alloc] initWithContentsOfFile:ICONP];
    img.imageScaling = NSImageScaleProportionallyUpOrDown;
    img.wantsLayer = YES; img.layer.cornerRadius = 20; img.layer.masksToBounds = YES;
    NSTextField *txt = [[NSTextField alloc] initWithFrame:NSMakeRect(52, 16, 110, 22)];
    txt.stringValue = @"Muse"; txt.font = [NSFont boldSystemFontOfSize:15];
    txt.textColor = [NSColor colorWithCalibratedRed:0.35 green:0.29 blue:0.45 alpha:1];
    txt.bordered = NO; txt.backgroundColor = NSColor.clearColor; txt.editable = NO;
    NSButton *btn = [[NSButton alloc] initWithFrame:pill.frame];
    btn.bordered = NO; btn.title = @""; btn.target = self; btn.action = @selector(togglePanel);
    [pill addSubview:img]; [pill addSubview:txt];
    [self.bubble.contentView addSubview:pill];
    [self.bubble.contentView addSubview:btn];
    [self.bubble orderFrontRegardless];

    NSRect pr = NSMakeRect(NSMaxX(NSScreen.mainScreen.frame) - 430, 210, 330, 300);
    self.panel = [[NSPanel alloc] initWithContentRect:pr styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskNonactivatingPanel backing:NSBackingStoreBuffered defer:NO];
    self.panel.title = @"Hablar con Muse";
    self.panel.level = NSFloatingWindowLevel;
    self.panel.collectionBehavior = NSWindowCollectionBehaviorCanJoinAllSpaces | NSWindowCollectionBehaviorFullScreenAuxiliary;
    NSView *v = [[NSView alloc] initWithFrame:pr];
    NSScrollView *scroll = [[NSScrollView alloc] initWithFrame:NSMakeRect(20, 150, 290, 100)];
    self.textView = [[NSTextView alloc] initWithFrame:NSMakeRect(0, 0, 290, 100)];
    self.textView.font = [NSFont systemFontOfSize:14];
    scroll.documentView = self.textView; scroll.hasVerticalScroller = YES; scroll.borderType = NSBezelBorder;
    self.status = [self label:@"Se verifica contigo antes de enviarse." x:20 y:14];
    self.status.font = [NSFont systemFontOfSize:11];
    self.status.textColor = NSColor.secondaryLabelColor;
    NSArray *subs = @[[self label:@"Háblame o escríbeme: al enviar se abre Muse con tu texto copiado." x:20 y:262], scroll,
                      [self button:@"Hablar con Muse" x:95 y:76 action:@selector(askClaude)],
                      [self button:@"Minimizar" x:20 y:38 action:@selector(hidePanel)],
                      [self button:@"Cerrar flotante" x:170 y:38 action:@selector(quitApp)], self.status];
    for (NSView *sub in subs) [v addSubview:sub];
    self.panel.contentView = v;
}
- (void)togglePanel { if (self.panel.isVisible) [self.panel orderOut:nil]; else { [self.panel orderFrontRegardless]; [NSApp activateIgnoringOtherApps:YES]; } }
- (void)hidePanel { [self.panel orderOut:nil]; }
- (void)quitApp { [NSApp terminate:nil]; }
- (void)askClaude {
    NSString *t = [self.textView.string stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet];
    if (!t.length) { self.status.stringValue = @"Primero escribe o dicta tu pedido."; return; }
    NSString *msg = [NSString stringWithFormat:@"Hola Muse, haz esta tarea por mí en mi Mac y verifícala conmigo antes de enviar o cambiar algo:\n%@", t];
    NSPasteboard *pb = NSPasteboard.generalPasteboard;
    [pb clearContents]; [pb setString:msg forType:NSPasteboardTypeString];
    self.status.stringValue = @"Pedido copiado. Se abre Muse: pégalo ahí.";
    [[NSWorkspace sharedWorkspace] openURL:[NSURL URLWithString:@"https://claude.ai/new"]];
}
@end

int main(int argc, const char *argv[]) {
    NSApplication *app = NSApplication.sharedApplication;
    AppDelegate *delegate = [AppDelegate new];
    app.delegate = delegate;
    return NSApplicationMain(argc, argv);
}
