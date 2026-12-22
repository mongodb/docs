import com.mongodb.AutoEncryptionSettings
import com.mongodb.MongoClientSettings
import java.util.Collections
import javax.net.ssl.SSLContext
import org.bouncycastle.jce.provider.BouncyCastleProvider
import org.bouncycastle.jsse.provider.BouncyCastleJsseProvider

val sslContext = SSLContext.getInstance(
  "TLS",
  new BouncyCastleJsseProvider(new BouncyCastleProvider())
)
sslContext.init(null, null, null)

val settings = MongoClientSettings.builder()
  .applyToSslSettings { builder =>
    builder.enabled(true)
    builder.context(sslContext)
  }
  .autoEncryptionSettings(
    AutoEncryptionSettings.builder()
      .kmsProviderSslContextMap(
        Collections.singletonMap("<KMS provider name>", sslContext))
      ...
      .build()
  )
  .build()
