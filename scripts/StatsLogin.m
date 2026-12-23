#import <AppKit/AppKit.h>
#import <AuthenticationServices/AuthenticationServices.h>

// Use a private pipe for the single-use callback. No system-wide URL handler.
@interface Login : NSObject <ASWebAuthenticationPresentationContextProviding, NSWindowDelegate>
@property(strong) NSWindow *window;
@property(strong) ASWebAuthenticationSession *session;
@end

@implementation Login
- (ASPresentationAnchor)presentationAnchorForWebAuthenticationSession:(ASWebAuthenticationSession *)session {
    return self.window;
}
- (void)windowWillClose:(NSNotification *)notification {
    [self.session cancel];
    exit(3);
}
@end

int main(void) {
    @autoreleasepool {
        NSData *input = [[NSFileHandle fileHandleWithStandardInput] readDataToEndOfFile];
        NSURL *url = [NSURL URLWithString:[[NSString alloc] initWithData:input encoding:NSUTF8StringEncoding]];
        if (![[url scheme] isEqual:@"https"] ||
            ![@[@"accounts.nintendo.com", @"ca.account.sony.com"] containsObject:url.host]) return 2;
        NSString *scheme = nil;
        for (NSURLQueryItem *item in [NSURLComponents componentsWithURL:url resolvingAgainstBaseURL:NO].queryItems)
            if ([item.name isEqual:@"redirect_uri"]) scheme = [NSURL URLWithString:item.value].scheme;
        if (!scheme.length) return 2;

        [NSApplication sharedApplication];
        [NSApp setActivationPolicy:NSApplicationActivationPolicyRegular];
        [NSApp finishLaunching];
        __attribute__((objc_precise_lifetime)) Login *login = [Login new];
        login.window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0,0,420,105)
            styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable
            backing:NSBackingStoreBuffered defer:NO];
        login.window.delegate = login;
        login.window.title = @"Hawks Stats";
        NSTextField *label = [NSTextField labelWithString:@"請在瀏覽器完成登入。關閉此視窗可取消。"];
        [label sizeToFit];
        [label setFrameOrigin:NSMakePoint(65,44)];
        [login.window.contentView addSubview:label];
        [login.window center];
        [login.window makeKeyAndOrderFront:nil];
        [NSApp activate];
        login.session = [[ASWebAuthenticationSession alloc] initWithURL:url callbackURLScheme:scheme
            completionHandler:^(NSURL *callback, NSError *error) {
                if (!callback || error) exit(3);
                [[NSFileHandle fileHandleWithStandardOutput] writeData:
                    [callback.absoluteString dataUsingEncoding:NSUTF8StringEncoding]];
                exit(0);
            }];
        login.session.presentationContextProvider = login;
        if (![login.session start]) return 4;
        [NSApp run];
        return 3;
    }
}
