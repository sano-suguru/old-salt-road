import bpy,sys
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb') if len(sys.argv)<2 else None
print(bpy.utils.user_resource('EXTENSIONS'))
if len(sys.argv)>1:
    bpy.ops.extensions.package_install_files(filepath=sys.argv[1],repo='user_default',enable_on_install=True)
    bpy.ops.wm.save_userpref()
import importlib
m=importlib.import_module('bl_ext.user_default.mpfb'); print(m)
