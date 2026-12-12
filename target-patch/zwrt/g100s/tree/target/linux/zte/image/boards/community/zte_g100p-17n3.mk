define Device/zte_G100P-17n3
  $(Device/zte-xgpon-onu-nand-ubi)
  DEVICE_VENDOR := ZTE
  DEVICE_MODEL := ZXEN G100P-17N3
  DEVICE_DTS := zx279133-zte-G100P-17n3
  DEVICE_COMPAT_VERSION := 2.0
  DEVICE_COMPAT_MESSAGE := 464 MiB single-system UBI layout (mtd7 16 MiB kernel + mtd8 464 MiB ubi)
  KERNEL_SIZE := 15360k
  DEVICE_PACKAGES += \
	kmod-zte-zx279201 \
	kmod-mt7996e \
	kmod-mt7996-firmware \
	wpad-openssl \
	iw iwinfo uboot-envtools \
	kmod-gpio-pca953x \
	kmod-i2c-gpio
  SUPPORTED_DEVICES := zte,G100P-17n3 zte,zxen-G100P-17n3
endef
TARGET_DEVICES += zte_G100P-17n3
