#!/usr/bin/env python3
import subprocess
import os
import sys

def run_git_command(command, cwd=None):
    """Run a git command and return the result"""
    try:
        result = subprocess.run(command, shell=True, cwd=cwd, 
                              capture_output=True, text=True)
        if result.returncode == 0:
            print(f"✅ {command}")
            print(result.stdout)
            return True
        else:
            print(f"❌ {command}")
            print(result.stderr)
            return False
    except Exception as e:
        print(f"❌ Error running {command}: {e}")
        return False

def main():
    # Change to dashapp directory
    os.chdir('dashapp')
    
    print("🔄 Git Push Script Starting...")
    print(f"📁 Working directory: {os.getcwd()}")
    
    # Add all files (except those in .gitignore)
    if not run_git_command("git add ."):
        print("❌ Failed to add files")
        sys.exit(1)
    
    # Check git status to see what files are staged
    run_git_command("git status")
    
    # Check if there are any changes to commit
    try:
        result = subprocess.run("git diff --staged --quiet", shell=True, cwd="dashapp")
        if result.returncode == 0:
            print("ℹ️  No changes to commit")
            print("📤 Proceeding with push...")
        else:
            print("📝 Committing changes...")
            if not run_git_command('git commit -m "Initial commit: Central Dashboard Application"'):
                print("❌ Failed to commit")
                sys.exit(1)
    except:
        print("📝 Committing changes...")
        if not run_git_command('git commit -m "Initial commit: Central Dashboard Application"'):
            print("❌ Failed to commit")
            sys.exit(1)
    
    # Push to GitHub
    print("🚀 Pushing to GitHub...")
    if not run_git_command("git push -u origin master"):
        print("❌ Failed to push")
        print("\n💡 Possible solutions:")
        print("1. Check if the repository exists on GitHub")
        print("2. Verify authentication credentials")
        print("3. Make sure you have push access to the repository")
        sys.exit(1)
    
    print("🎉 Successfully pushed to GitHub!")

if __name__ == "__main__":
    main()
