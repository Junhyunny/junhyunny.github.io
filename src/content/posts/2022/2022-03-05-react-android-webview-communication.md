---
title: "React 서비스 화면과 Android WebView 통신"
publishedAt: "2022-03-05"
updatedAt: "2026-12-03T17:33:08+09:00"
canonicalPath: "/react/android/react-android-webview-communication/"
categories:
  - "react"
  - "android"
summary: "@JavascriptInterface 애너테이션으로 안드로이드 웹뷰에 자바스크립트 인터페이스를 추가하고, 리액트 화면에서 window 객체의 android 객체로 네이티브 기능을 호출하는 방법을 정리했다."
recommendedPosts:
  - title: "안드로이드 웹뷰(Android WebView) 예제"
    href: "https://junhyunny.github.io/android/android-webview/"
---

## 0. 들어가면서

이번 글에서는 [안드로이드 웹뷰(Android WebView) 예제][android-webview-link]에서 만든 애플리케이션과 리액트 서비스 화면이 데이터를 주고받도록 만들었다.

## 1. 안드로이드 웹뷰와 HTML 문서의 관계

리액트 서비스 화면과 안드로이드 웹뷰의 통신을 이해하려면 둘 사이의 관계를 파악해야 한다. 웹뷰는 안드로이드에게는 하나의 뷰(view)이지만, HTML 문서 입장에서는 자신을 렌더링해 주는 브라우저다. 웹뷰가 리액트 서비스로 요청을 보내면 HTML 문서를 응답으로 받는다. 이후 웹뷰와 HTML 문서의 관계는 다음과 같다.

1. 웹뷰는 전달받은 HTML 문서를 렌더링한다.
2. 웹뷰는 리액트 서비스에서 전달받은 HTML 문서가 호출할 수 있는 네이티브 함수를 제공할 수 있다.
  - 브라우저가 `window` 객체로 `Web API` 기능을 제공하듯이 웹뷰도 `window` 객체로 네이티브 기능을 제공한다.
  - HTML 문서는 `JavaScript` 코드로 `window` 객체의 네이티브 함수를 호출한다.
3. 웹뷰는 `JavaScript` 코드를 실행할 수 있다.
  - `JavaScript` 코드를 실행해 자신이 렌더링 중인 HTML 문서를 조작할 수 있다.

<div class="block-break" align="center">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/react-android-webview-communication-01.png" width="100%" class="image__border">
</div>

안드로이드 웹뷰와 HTML 문서는 다음과 같은 방법으로 통신한다.

- 웹뷰 인스턴스는 렌더링 중인 HTML 문서에 네이티브 메서드를 호출할 수 있는 인터페이스를 제공한다.
- 웹뷰 인스턴스는 자신의 `evaluateJavascript` 메서드로 `JavaScript` 코드를 실행할 수 있다.

<div align="center">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/react-android-webview-communication-02.png" width="55%" class="image__border">
</div>

## 2. 안드로이드 웹뷰에 JavaScript 인터페이스 추가

안드로이드 웹뷰가 HTML 문서와 통신하기 위한 JavaScript 인터페이스를 만들어 보자. HTML 문서에서 호출할 수 있는 메서드를 정의하고, 이 메서드에 `@JavascriptInterface` 애너테이션을 추가한다. 각 메서드의 기능은 다음과 같다.

- `showToastMessage` 메서드
  - HTML 문서에서 전달한 메시지를 토스트로 화면에 띄운다.
- `callJavaScriptFunction` 메서드
  - 5초 뒤 `JavaScript` 코드를 이용해 커스텀 이벤트(CustomEvent)를 발행한다.
  - 커스텀 이벤트의 이름은 `"javascriptFunction"`이다.
  - 발행한 이벤트를 이용해 리액트 서비스의 상태를 변경한다.

```java
package com.example.myapplication.web;

import android.app.Activity;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;

public class JavascriptCallbackClient {

    private Activity mContext;
    private WebView webView;

    public JavascriptCallbackClient(Activity activity, WebView webView) {
        this.mContext = activity;
        this.webView = webView;
    }

    private String publishEvent(String functionName, String data) {
        StringBuffer buffer = new StringBuffer()
                .append("window.dispatchEvent(\n")
                .append("   new CustomEvent(\"").append(functionName).append("\", {\n")
                .append("           detail: {\n")
                .append("               data: ").append(data).append("\n")
                .append("           }\n")
                .append("       }\n")
                .append("   )\n")
                .append(");");
        return buffer.toString();
    }

    @JavascriptInterface
    public void showToastMessage(final String message) {
        Toast.makeText(mContext, message, Toast.LENGTH_SHORT).show();
    }

    @JavascriptInterface
    public void callJavaScriptFunction() {
        webView.postDelayed(() -> {
            webView.evaluateJavascript(publishEvent("javascriptFunction", "\"Hello, I'm message from Android\""),
                    (result) -> {
                        Toast.makeText(mContext, result, Toast.LENGTH_SHORT).show();
                    }
            );
        }, 5000);
    }
}
```

인터페이스를 만들었으면 웹뷰에 등록한다. 전체 코드는 [안드로이드 웹뷰(Android WebView) 예제][android-webview-link]를 참고하길 바란다.

- `WebView` 클래스의 `addJavascriptInterface` 메서드로 이전 단계에서 만든 `JavascriptCallbackClient` 객체를 등록한다.
- HTML 문서에서 사용할 수 있도록 이름을 `android`로 지정한다.
  - `window` 객체에서 `android` 객체를 꺼내 사용할 수 있다.
- 리액트 서비스를 호출할 수 있도록 주소를 변경한다.
  - 안드로이드 앱은 리액트 서비스 주소를 모르기 때문에 `LAN IP`를 전달한다.

```java
package com.example.myapplication;

public class FirstFragment extends Fragment {

    private FragmentFirstBinding binding;

    private WebView webView;
    private ProgressBar progressBar;
    private EditText urlEditText;
    private OnBackPressedCallback onBackPressedCallback;

    public void initWebView() {

        webView.setWebViewClient(new WebViewClient() {

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                progressBar.setVisibility(View.VISIBLE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                progressBar.setVisibility(View.GONE);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                view.loadUrl(url);
                return true;
            }
        });

        WebSettings webSettings = webView.getSettings();
        webSettings.setJavaScriptEnabled(true);

        // JavaScript 인터페이스 등록
        webView.addJavascriptInterface(new JavascriptCallbackClient(requireActivity(), webView), "android");
        webView.loadUrl("http://192.168.0.216:3000/");
    }

    // ...
}
```

## 3. 리액트 애플리케이션 구현

이제 안드로이드 웹뷰와 통신할 리액트 애플리케이션을 작성해 보자. `window` 객체에서 관리 중인 `android` 객체를 사용한다. 각 함수와 이벤트의 동작은 다음과 같다.

- `showToastMessage` 함수
  - "Hello Native Callback" 메시지를 전달해 토스트 메시지를 띄운다.
- `callJavaScriptFunction` 함수
  - 네이티브 앱이 5초 뒤에 `javascriptFunction` 이벤트를 발행한다.
- `javascriptFunction` 이벤트
  - 안드로이드 웹뷰에서 발행하는 이벤트를 처리할 리스너를 등록한다.
  - 네이티브 앱에서 전달받은 내용으로 화면에 보이는 메시지를 변경한다.

```jsx
import logo from './logo.svg'
import './App.css'
import {useEffect, useState} from "react";

function App() {

    const [messageFromAndroid, setMessageFromAndroid] = useState('Hello Vite + React!');

    useEffect(() => {

        const eventFromAndroid = async (event) => {
            setMessageFromAndroid(event.detail.data);
        }

        window.addEventListener('javascriptFunction', eventFromAndroid);

        if (window.android) {
            window.android.showToastMessage("Hello Native Callback");
            window.android.callJavaScriptFunction();
        }

        return () => {
            window.removeEventListener('javascriptFunction', eventFromAndroid);
        };
    }, []);

    return (<div className="App">
        <header className="App-header">
            <img src={logo} className="App-logo" alt="logo"/>
            <p>{messageFromAndroid}</p>
            <p>
                Edit <code>App.jsx</code> and save to test HMR updates.
            </p>
            <p>
                <a
                    className="App-link"
                    href="https://reactjs.org"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    Learn React
                </a>
                {' | '}
                <a
                    className="App-link"
                    href="https://vitejs.dev/guide/features.html"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    Vite Docs
                </a>
            </p>
        </header>
    </div>)
}

export default App
```

## 4. 안드로이드 에뮬레이터 테스트

안드로이드 에뮬레이터에서 테스트하면 토스트 메시지가 정상적으로 뜨는 것을 확인할 수 있다.

<div align="left">
  <img src="https://raw.githubusercontent.com/Junhyunny/junhyunny-blog-2022/main/react-android-webview-communication-03.gif" width="50%" class="image__border">
</div>

#### TEST CODE REPOSITORY

- <https://github.com/Junhyunny/blog-in-action/tree/master/2022-03-05-android-webview-communication>

#### REFERENCE

- <https://developer.mozilla.org/ko/docs/Web/API/CustomEvent/CustomEvent>
- <https://programmer-eun.tistory.com/54>

[android-webview-link]: https://junhyunny.github.io/android/android-webview/
