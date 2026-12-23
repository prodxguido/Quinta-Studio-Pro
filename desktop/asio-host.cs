using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Threading;
using Microsoft.Win32;
using System.Collections.Generic;
class AsioHost {
 [DllImport("ole32.dll")] static extern int CoInitializeEx(IntPtr p,int flags);
 [DllImport("ole32.dll")] static extern int CoCreateInstance(ref Guid cls,IntPtr outer,uint context,ref Guid iid,out IntPtr obj);
 [DllImport("user32.dll")] static extern IntPtr GetDesktopWindow();
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate int Init(IntPtr p,IntPtr sys);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate int GetLongs(IntPtr p,out int a,out int b);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate int Rate(IntPtr p,out double r);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate int Info(IntPtr p,ref Channel c);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate int Buffers(IntPtr p,IntPtr b,int n,int size,ref Callbacks cb);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate int Simple(IntPtr p);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate int Size(IntPtr p,out int a,out int b,out int c,out int d);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate void Switch(int index,int direct);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate void Changed(double rate);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate int Message(int selector,int value,IntPtr message,IntPtr opt);
 [UnmanagedFunctionPointer(CallingConvention.Cdecl)] delegate IntPtr TimeSwitch(IntPtr time,int index,int direct);
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Ansi)] struct Channel {
  public int channel,input,active,group,type;
  [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] public string name;
 }
 [StructLayout(LayoutKind.Sequential)] struct Buffer {public int input,channel;public IntPtr a,b;}
 [StructLayout(LayoutKind.Sequential)] struct Callbacks {public IntPtr sw,rate,msg,time;}
 static IntPtr driver,bufferPtr;static int sampleType,frames;static FileStream file;static BinaryWriter writer;static long samples;static readonly object gate=new object();
 static Switch sw=OnSwitch;static Changed changed=delegate(double r){};static Message msg=OnMessage;static TimeSwitch ts=OnTime;
 static T Method<T>(int index) where T:class {
  IntPtr table=Marshal.ReadIntPtr(driver),ptr=Marshal.ReadIntPtr(table,index*IntPtr.Size);
  return Marshal.GetDelegateForFunctionPointer(ptr,typeof(T)) as T;
 }
 static int OnMessage(int s,int v,IntPtr m,IntPtr o){if(s==1)return v>=1&&v<=7?1:0;if(s==2)return 2;if(s==3||s==4||s==5)return 1;return 0;}
 static IntPtr OnTime(IntPtr t,int i,int d){OnSwitch(i,d);return t;}
 static void OnSwitch(int index,int direct){
  lock(gate){if(writer==null)return;try{
   Buffer b=(Buffer)Marshal.PtrToStructure(bufferPtr,typeof(Buffer));IntPtr p=index==0?b.a:b.b;
   for(int i=0;i<frames;i++){
    float x=0;
    if(sampleType==16)x=Marshal.ReadInt16(p,i*2)/32768f;
    else if(sampleType==17){int n=Marshal.ReadByte(p,i*3)|(Marshal.ReadByte(p,i*3+1)<<8)|(Marshal.ReadByte(p,i*3+2)<<16);x=(n<<8>>8)/8388608f;}
    else if(sampleType==18)x=Marshal.ReadInt32(p,i*4)/2147483648f;
    else if(sampleType==19)x=BitConverter.ToSingle(BitConverter.GetBytes(Marshal.ReadInt32(p,i*4)),0);
    else if(sampleType==20)x=(float)Marshal.PtrToStructure(IntPtr.Add(p,i*8),typeof(double));
    else if(sampleType>=24&&sampleType<=32){int bits=new int[]{16,18,20,24,32,32,32,32,32}[sampleType-24];x=(float)(Marshal.ReadInt32(p,i*4)/Math.Pow(2,bits-1));}
    writer.Write((short)(Math.Max(-1,Math.Min(.999969,x))*32768));samples++;
   }
  }catch{}}
 }
 static void Header(int rate,long count){writer.Write(System.Text.Encoding.ASCII.GetBytes("RIFF"));writer.Write((int)(36+count*2));writer.Write(System.Text.Encoding.ASCII.GetBytes("WAVEfmt "));writer.Write(16);writer.Write((short)1);writer.Write((short)1);writer.Write(rate);writer.Write(rate*2);writer.Write((short)2);writer.Write((short)16);writer.Write(System.Text.Encoding.ASCII.GetBytes("data"));writer.Write((int)(count*2));}
 [STAThread] static int Main(string[] args){
  var json=new JavaScriptSerializer();
  try{
   if(args.Length==0||args[0]=="list"){var names=new List<object>();using(var root=Registry.LocalMachine.OpenSubKey(@"SOFTWARE\ASIO"))if(root!=null)foreach(string n in root.GetSubKeyNames())using(var k=root.OpenSubKey(n)){string id=k.GetValue("CLSID") as string;if(id!=null)names.Add(new {name=n,clsid=id});}Console.WriteLine(json.Serialize(names));return 0;}
   CoInitializeEx(IntPtr.Zero,2);Guid cls=new Guid(args[1]),iid=cls;
   int hr=CoCreateInstance(ref cls,IntPtr.Zero,1,ref iid,out driver);if(hr!=0)throw new Exception("No se pudo cargar el controlador: "+hr.ToString("X8"));
   if(Method<Init>(3)(driver,GetDesktopWindow())==0)throw new Exception("El controlador ASIO no pudo iniciarse. Revisá la conexión o si está ocupado.");
   int inputs,outputs;Method<GetLongs>(9)(driver,out inputs,out outputs);double rate;Method<Rate>(13)(driver,out rate);
   if(args[0]=="probe"){
    var channels=new List<object>();for(int i=0;i<inputs;i++){var c=new Channel();c.channel=i;c.input=1;if(Method<Info>(18)(driver,ref c)==0)channels.Add(new {index=i,name=c.name,type=c.type});}
    int inputLatency=0,outputLatency=0;Method<GetLongs>(10)(driver,out inputLatency,out outputLatency);
    Console.WriteLine(json.Serialize(new {rate=rate,inputs=channels,outputs=outputs,inputLatency=inputLatency,outputLatency=outputLatency}));Method<Simple>(2)(driver);return 0;
   }
   int channel=int.Parse(args[2]);if(channel<0||channel>=inputs)throw new Exception("Entrada inválida");
   var info=new Channel();info.channel=channel;info.input=1;Method<Info>(18)(driver,ref info);sampleType=info.type;
   int min,max,preferred,gran;Method<Size>(11)(driver,out min,out max,out preferred,out gran);frames=preferred;
   bufferPtr=Marshal.AllocHGlobal(Marshal.SizeOf(typeof(Buffer)));Marshal.StructureToPtr(new Buffer{input=1,channel=channel},bufferPtr,false);
   var cb=new Callbacks{sw=Marshal.GetFunctionPointerForDelegate(sw),rate=Marshal.GetFunctionPointerForDelegate(changed),msg=Marshal.GetFunctionPointerForDelegate(msg),time=Marshal.GetFunctionPointerForDelegate(ts)};
   hr=Method<Buffers>(19)(driver,bufferPtr,1,frames,ref cb);if(hr!=0)throw new Exception("No se pudo abrir la entrada ASIO: "+hr);
   file=new FileStream(args[3],FileMode.CreateNew,FileAccess.Write,FileShare.Read);writer=new BinaryWriter(file);Header((int)rate,0);
   hr=Method<Simple>(7)(driver);if(hr!=0)throw new Exception("No se pudo iniciar ASIO: "+hr);
   Console.WriteLine("READY");Console.Out.Flush();Console.ReadLine();
   Method<Simple>(8)(driver);lock(gate){file.Position=0;Header((int)rate,samples);writer.Dispose();writer=null;}
   Method<Simple>(20)(driver);Marshal.FreeHGlobal(bufferPtr);Method<Simple>(2)(driver);return 0;
  }catch(Exception e){Console.Error.WriteLine(e.Message);return 1;}
 }
}
