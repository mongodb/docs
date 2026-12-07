require 'bundler/inline'

gemfile do
  source 'https://rubygems.org'
  gem 'mongo'
  gem 'ffi'
end

require 'socket'

key_vault_client = Mongo::Client.new('<connection string>')
kms_providers = {
  aws: {
    access_key_id: '<AWS access key ID>',
    secret_access_key: '<AWS secret access key>'
  }
}

# start-kms-connect-callback
connect_via_proxy = lambda do |host, port, timeout_ms|
  timeout = timeout_ms ? timeout_ms / 1_000.0 : nil

  # Opens a plain connection to the proxy, not to the KMS host
  socket = Socket.tcp('proxy.example.com', 8080, connect_timeout: timeout)
  begin
    # Asks the proxy to tunnel to the KMS host
    socket.write("CONNECT #{host}:#{port} HTTP/1.1\r\n" \
                 "Host: #{host}:#{port}\r\n\r\n")
    status = socket.gets
    unless status&.start_with?('HTTP/1.1 200')
      raise "Proxy refused the CONNECT request: #{status.inspect}"
    end

    # Reads the rest of the response headers so that the TLS handshake
    # does not read them as tunneled bytes
    loop do
      line = socket.gets
      break if line.nil? || line == "\r\n"
    end
  rescue StandardError
    socket.close
    raise
  end

  # Returns the socket so that the driver can perform the TLS handshake
  socket
end

client_encryption = Mongo::ClientEncryption.new(
  key_vault_client,
  key_vault_namespace: '<key vault namespace>',
  kms_providers: kms_providers,
  kms_connect_callback: connect_via_proxy
)
# end-kms-connect-callback
