# Reproducible Java build launcher

Install a **full JDK 21** and check `java --version`, `javac --version` and
`JAVA_HOME` in the same terminal. From `java-service`:

```powershell
.\mvnw.cmd --version
.\mvnw.cmd -B test
```

On Linux/macOS use `./mvnw --version` and `./mvnw -B test`. The shell launcher is
executable in Git. Windows uses the supplied `.cmd` file; do not change PowerShell
script policy or paste credentials into a command just to run it.

The official Apache Maven Wrapper 3.3.2 only-script launchers download pinned Maven
3.9.9 from Maven Central on first use and check its SHA-256 against the committed
property. The pinned ZIP was checked against the published [SHA-512 file](https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.9.9/apache-maven-3.9.9-bin.zip.sha512)
before recording its SHA-256. These are tested pins, not a claim of latest versions
or a full dependency security audit. No Maven binary/JAR, private settings, CA
truststore, credentials or dotenv file is committed.

Initial use needs network access. The Unix only-script path needs a supported
downloader (wget/curl, or its Java fallback) and **unzip** for the pinned ZIP;
Windows uses PowerShell download/extraction. Missing tools or a checksum mismatch
should be fixed, not bypassed by removing the checksum. Check corporate proxy/CA
setup with your administrator; never disable TLS verification. Maven dependencies
also require network access unless already cached. Cached distributions are reused;
the download checksum is not continuous cache-integrity or environment verification.

CI now runs the wrapper with a full Temurin JDK 21. It does not skip tests, use a
different Java target or require a manually installed Maven. Runtime application
startup still needs configured PostgreSQL; the automated API/storage tests use H2.
This launcher does not validate a live PostgreSQL deployment or migrate data.

Local verification used a fresh Unix wrapper download and all Java tests. This
executor's stripped JDK lacks `ct.sym`, so local compilation explicitly used Java
21 source/target flags with an empty release setting. That exception is **not**
committed into the POM or CI; normal JDK/CI builds retain `--release 21`. Windows
launcher content/configuration was checked, but no Windows execution is claimed.
