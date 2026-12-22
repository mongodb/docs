import com.mongodb.AutoEncryptionSettings
import com.mongodb.MongoClientSettings
import javax.net.ssl.SSLContext
import org.bouncycastle.jce.provider.BouncyCastleProvider
import org.bouncycastle.jsse.provider.BouncyCastleJsseProvider

val sslContext = SSLContext.getInstance(
    "TLS",
    BouncyCastleJsseProvider(BouncyCastleProvider())
)
sslContext.init(null, null, null)

val settings = MongoClientSettings.builder()
    .applyToSslSettings { builder ->
        builder.enabled(true)
        builder.context(sslContext)
    }
    .autoEncryptionSettings(
        AutoEncryptionSettings.builder()
            .kmsProviderSslContextMap(mapOf("<KMS provider name>" to sslContext))
            ...
            .build()
    )
    .build()
